-- ============================================================
-- 0045_fiscal_landed_cost.sql — o estoque fiscal passa a usar o custo de
-- aquisição da linha (`document_items.landed_total`, 0211 do catálogo: valor da
-- linha com frete, seguro, IPI, ICMS-ST e outras despesas, menos desconto),
-- com fallback para o valor da linha. Também enriquece `store_fiscal_lines()`
-- com os dados da nota que o produto herda (NCM, código, fornecedor, data).
--
--   * `store_fiscal_events`: só muda `amount` (custo de aquisição). Mesmas colunas.
--   * `store_fiscal_lines()`: ganha colunas; como o tipo de retorno muda, a função
--     é recriada (drop + create).
-- Depende da 0211 do catálogo e da 0043/0044 da loja.
-- ============================================================

create or replace view store_fiscal_events with (security_invoker = true) as
  select
    coalesce(di.material_ref_id::text,
             case when nullif(btrim(di.material_label), '') is not null then 'label:' || lower(btrim(di.material_label)) end,
             'none') as material_key,
    di.material_ref_id as ref_id,
    nullif(btrim(di.material_label), '') as label,
    'entry'::text as kind,
    coalesce(d.issue_date, d.document_date, d.created_at::date) as event_date,
    di.net_weight_kg as kg,
    coalesce(di.landed_total, di.total, 0) as amount,
    di.ncm as ncm,
    d.id as doc_id,
    ('NF ' || coalesce(nullif(d.nfe_number, ''), 's/n') || coalesce(' · ' || nullif(d.supplier_name, ''), '')) as description,
    d.id as entity_id
  from document_items di
  join documents d on d.id = di.document_id
  where d.in_store and d.deleted_at is null and d.store_sale_id is null
    and di.destination = 'resale' and di.net_weight_kg is not null

  union all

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

drop function if exists store_fiscal_lines();

create function store_fiscal_lines()
returns table (
  item_id uuid,
  document_id uuid,
  event_date date,
  doc_label text,
  description text,
  material_name text,
  entry_kg numeric,
  goods_amount numeric,
  amount numeric,
  cost_per_kg numeric,
  products_count integer,
  products_without_weight integer,
  allocated_kg numeric,
  sold_kg numeric,
  stock_kg numeric,
  bulk_kg numeric,
  product_code text,
  ncm text,
  supplier_id uuid,
  supplier_storefront_id uuid
)
language sql stable
set search_path = public
as $$
  select
    li.id,
    d.id,
    coalesce(d.issue_date, d.document_date, d.created_at::date),
    ('NF ' || coalesce(nullif(d.nfe_number, ''), 's/n') || coalesce(' · ' || nullif(d.supplier_name, ''), '')),
    coalesce(nullif(btrim(li.description), ''), 'Linha da nota'),
    coalesce(initcap(coalesce(m.name_pt, m.name_en)), nullif(btrim(li.material_label), ''), 'Sem material'),
    li.net_weight_kg,
    coalesce(li.total, 0),
    coalesce(li.landed_total, li.total, 0),
    case when li.net_weight_kg > 0 then coalesce(li.landed_total, li.total, 0) / li.net_weight_kg end,
    coalesce(pp.n, 0),
    coalesce(pp.n_without_weight, 0),
    coalesce(pp.allocated, 0),
    coalesce(pp.sold, 0),
    coalesce(pp.stock, 0),
    li.net_weight_kg - coalesce(pp.allocated, 0),
    nullif(btrim(li.product_code), ''),
    li.ncm,
    d.supplier_id,
    d.supplier_storefront_id
  from document_items li
  join documents d on d.id = li.document_id
  left join minerals_reference m on m.id = li.material_ref_id
  left join lateral (
    select
      count(*)::integer as n,
      count(*) filter (where x.w is null)::integer as n_without_weight,
      coalesce(sum(x.w * (x.sold + x.stock)), 0) as allocated,
      coalesce(sum(x.w * x.sold), 0) as sold,
      coalesce(sum(x.w * x.stock), 0) as stock
    from (
      select
        coalesce(p.weight_g, p.weight_ct * 0.2) / 1000.0 as w,
        coalesce((select sum(si.quantity) from store_sale_items si where si.product_id = p.id), 0) as sold,
        case when p.deleted_at is null then p.stock_quantity else 0 end as stock
      from store_products p
      where p.source_item_id = li.id
    ) x
  ) pp on true
  where d.in_store and d.deleted_at is null and d.store_sale_id is null
    and li.destination = 'resale' and li.net_weight_kg is not null
  order by 3 desc, 4;
$$;

revoke execute on function store_fiscal_lines() from public;
grant execute on function store_fiscal_lines() to authenticated;
