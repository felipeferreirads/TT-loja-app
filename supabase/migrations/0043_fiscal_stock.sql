-- ============================================================
-- 0043_fiscal_stock.sql — painel "Estoque fiscal" (kg por material).
-- Ver ../../docs/PLANO-PAINEL-FISCAL-E-DOCUMENTOS-HIBRIDOS.md, Fases 3 e 4.
-- Depende da 0210 do catálogo (`document_items.destination/material_*/net_weight_kg`).
--
--   * `store_stock_adjustments` — baixas de peso que não são venda: perda,
--     quebra, amostra, doação, uso próprio, transferência para a coleção e
--     beneficiamento (corte/polimento). Peso em kg, por material.
--   * `store_fiscal_events` — view única de eventos de peso por material:
--     entradas (linhas de revenda das notas de entrada da loja), saídas por
--     venda (quantidade × peso do produto) e baixas. `security_invoker`: vale a
--     RLS de quem consulta.
--   * `store_fiscal_stock(p_from, p_to)` — saldo por material no período.
--   * `store_fiscal_stock_detail(p_key, p_from, p_to)` — eventos de um material.
--   * `store_fiscal_quality()` — contagens de dado faltando.
--
-- Chave do material: `material_ref_id` (Atlas Mineral) quando existe; senão o
-- texto livre em minúsculas ("label:geodo"); senão "none". Variedade e espécie
-- do Atlas são materiais distintos (Ametista ≠ Quartzo).
-- Aditiva: não altera nenhuma tabela existente.
-- ============================================================

create table if not exists store_stock_adjustments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id),
  adjustment_date date not null default current_date,
  material_ref_id uuid references minerals_reference (id) on delete set null,
  material_label text,
  weight_kg numeric not null check (weight_kg > 0),
  reason text not null
    check (reason in ('loss', 'breakage', 'sample', 'donation', 'own_use', 'to_collection', 'processing')),
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists store_stock_adjustments_date_idx on store_stock_adjustments (adjustment_date);

alter table store_stock_adjustments enable row level security;
alter table store_stock_adjustments force row level security;
drop policy if exists owner_all on store_stock_adjustments;
create policy owner_all on store_stock_adjustments
  for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- ------------------------------------------------------------
-- Eventos de peso por material.
-- ------------------------------------------------------------
create or replace view store_fiscal_events with (security_invoker = true) as
  -- Entradas: linhas de revenda das notas de entrada (não de venda) da loja.
  select
    coalesce(di.material_ref_id::text,
             case when nullif(btrim(di.material_label), '') is not null then 'label:' || lower(btrim(di.material_label)) end,
             'none') as material_key,
    di.material_ref_id as ref_id,
    nullif(btrim(di.material_label), '') as label,
    'entry'::text as kind,
    coalesce(d.issue_date, d.document_date, d.created_at::date) as event_date,
    di.net_weight_kg as kg,
    coalesce(di.total, 0) as amount,
    di.ncm as ncm,
    d.id as doc_id,
    ('NF ' || coalesce(nullif(d.nfe_number, ''), 's/n') || coalesce(' · ' || nullif(d.supplier_name, ''), '')) as description,
    d.id as entity_id
  from document_items di
  join documents d on d.id = di.document_id
  where d.in_store and d.deleted_at is null and d.store_sale_id is null
    and di.destination = 'resale' and di.net_weight_kg is not null

  union all

  -- Saídas por venda: quantidade × peso do produto (g, ou quilates × 0,2 g), em kg.
  select
    coalesce(pm.mineral_reference_id::text,
             case when nullif(btrim(pm.name), '') is not null then 'label:' || lower(btrim(pm.name)) end,
             'none'),
    pm.mineral_reference_id,
    nullif(btrim(pm.name), ''),
    'sale'::text,
    (s.sale_date at time zone 'America/Sao_Paulo')::date,
    si.quantity * coalesce(p.weight_g, p.weight_ct * 0.2) / 1000.0,
    0,
    null::text,
    null::uuid,
    (coalesce(p.name, '(produto removido)') || ' × ' || si.quantity),
    p.id
  from store_sale_items si
  join store_sales s on s.id = si.sale_id
  left join store_products p on p.id = si.product_id
  left join lateral (
    select m.mineral_reference_id, m.name
    from store_product_minerals m
    where m.product_id = p.id
    order by m.is_main desc, m.sort_order
    limit 1
  ) pm on true

  union all

  -- Baixas lançadas à mão.
  select
    coalesce(a.material_ref_id::text,
             case when nullif(btrim(a.material_label), '') is not null then 'label:' || lower(btrim(a.material_label)) end,
             'none'),
    a.material_ref_id,
    nullif(btrim(a.material_label), ''),
    'adjustment'::text,
    a.adjustment_date,
    a.weight_kg,
    0,
    null::text,
    null::uuid,
    (a.reason || coalesce(' · ' || nullif(a.notes, ''), '')),
    a.id
  from store_stock_adjustments a;

-- ------------------------------------------------------------
-- Saldo por material. `p_from`/`p_to` nulos = sem limite.
-- Saldo inicial = tudo antes de `p_from`; colunas do período entre as datas;
-- saldo final = inicial + entradas − saídas − baixas. Custo médio ponderado =
-- valor das entradas ÷ kg das entradas até `p_to`.
-- ------------------------------------------------------------
create or replace function store_fiscal_stock(p_from date, p_to date)
returns table (
  material_key text,
  material_ref_id uuid,
  material_name text,
  ncms text,
  opening_kg numeric,
  entries_kg numeric,
  sales_kg numeric,
  adjustments_kg numeric,
  closing_kg numeric,
  avg_cost_per_kg numeric,
  stock_value numeric,
  notes_count integer
)
language sql stable
set search_path = public
as $$
  with params as (
    select coalesce(p_from, date '1900-01-01') as f, coalesce(p_to, date '2999-12-31') as t
  ),
  g as (
    select
      e.material_key,
      (array_agg(e.ref_id) filter (where e.ref_id is not null))[1] as ref_id,
      max(e.label) as label,
      string_agg(distinct e.ncm, ', ') filter (where e.ncm is not null) as ncms,
      coalesce(sum(e.kg) filter (where e.kind = 'entry' and e.event_date < pr.f), 0)
        - coalesce(sum(e.kg) filter (where e.kind = 'sale' and e.event_date < pr.f), 0)
        - coalesce(sum(e.kg) filter (where e.kind = 'adjustment' and e.event_date < pr.f), 0) as opening_kg,
      coalesce(sum(e.kg) filter (where e.kind = 'entry' and e.event_date between pr.f and pr.t), 0) as entries_kg,
      coalesce(sum(e.kg) filter (where e.kind = 'sale' and e.event_date between pr.f and pr.t), 0) as sales_kg,
      coalesce(sum(e.kg) filter (where e.kind = 'adjustment' and e.event_date between pr.f and pr.t), 0) as adjustments_kg,
      sum(e.amount) filter (where e.kind = 'entry' and e.event_date <= pr.t) as cost_amount,
      sum(e.kg) filter (where e.kind = 'entry' and e.event_date <= pr.t) as cost_kg,
      count(distinct e.doc_id) filter (where e.kind = 'entry' and e.event_date <= pr.t)::integer as notes_count
    from store_fiscal_events e
    cross join params pr
    where e.event_date <= pr.t
    group by e.material_key
  )
  select
    g.material_key,
    g.ref_id,
    coalesce(initcap(coalesce(m.name_pt, m.name_en)), g.label, 'Sem material'),
    g.ncms,
    g.opening_kg,
    g.entries_kg,
    g.sales_kg,
    g.adjustments_kg,
    g.opening_kg + g.entries_kg - g.sales_kg - g.adjustments_kg,
    case when coalesce(g.cost_kg, 0) > 0 then g.cost_amount / g.cost_kg end,
    case
      when coalesce(g.cost_kg, 0) > 0 and (g.opening_kg + g.entries_kg - g.sales_kg - g.adjustments_kg) > 0
        then (g.opening_kg + g.entries_kg - g.sales_kg - g.adjustments_kg) * (g.cost_amount / g.cost_kg)
      else 0
    end,
    coalesce(g.notes_count, 0)
  from g
  left join minerals_reference m on m.id = g.ref_id
  order by 3;
$$;

-- Eventos de um material no período (entradas, vendas e baixas), do mais novo ao mais antigo.
create or replace function store_fiscal_stock_detail(p_key text, p_from date, p_to date)
returns table (
  kind text,
  event_date date,
  description text,
  kg numeric,
  amount numeric,
  entity_id uuid
)
language sql stable
set search_path = public
as $$
  select e.kind, e.event_date, e.description, e.kg, e.amount, e.entity_id
  from store_fiscal_events e
  where e.material_key = p_key
    and e.event_date between coalesce(p_from, date '1900-01-01') and coalesce(p_to, date '2999-12-31')
  order by e.event_date desc, e.kind;
$$;

-- Dado faltando que deixa o saldo impreciso.
create or replace function store_fiscal_quality()
returns table (
  lines_without_destination integer,
  lines_without_material integer,
  lines_without_weight integer,
  sale_items_without_weight integer,
  sale_items_without_material integer
)
language sql stable
set search_path = public
as $$
  select
    (select count(*) from document_items di join documents d on d.id = di.document_id
      where d.in_store and d.deleted_at is null and d.store_sale_id is null and di.destination is null)::integer,
    (select count(*) from document_items di join documents d on d.id = di.document_id
      where d.in_store and d.deleted_at is null and d.store_sale_id is null and di.destination = 'resale'
        and di.material_ref_id is null and nullif(btrim(di.material_label), '') is null)::integer,
    (select count(*) from document_items di join documents d on d.id = di.document_id
      where d.in_store and d.deleted_at is null and d.store_sale_id is null and di.destination = 'resale'
        and di.net_weight_kg is null)::integer,
    (select count(*) from store_sale_items si left join store_products p on p.id = si.product_id
      where p.id is null or (p.weight_g is null and p.weight_ct is null))::integer,
    (select count(*) from store_sale_items si
      where not exists (select 1 from store_product_minerals m where m.product_id = si.product_id))::integer;
$$;

revoke execute on function store_fiscal_stock(date, date) from public;
revoke execute on function store_fiscal_stock_detail(text, date, date) from public;
revoke execute on function store_fiscal_quality() from public;
grant execute on function store_fiscal_stock(date, date) to authenticated;
grant execute on function store_fiscal_stock_detail(text, date, date) to authenticated;
grant execute on function store_fiscal_quality() to authenticated;
