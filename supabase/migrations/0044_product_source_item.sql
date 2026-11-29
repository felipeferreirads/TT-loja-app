-- ============================================================
-- 0044_product_source_item.sql — rastreio por linha da nota (Fase 5 do plano
-- docs/PLANO-PAINEL-FISCAL-E-DOCUMENTOS-HIBRIDOS.md do repo do catálogo).
--
--   * `store_products.source_item_id` — linha de nota (`document_items`) de onde
--     o material do produto veio. Nulo = sem origem informada. Apagar a linha só
--     desvincula (`on delete set null`).
--   * Gatilho: ao definir a origem, o produto também é vinculado ao documento da
--     linha (`document_store_products`), para aparecer na ficha do documento.
--   * `store_fiscal_lines()` — posição atual de cada linha de revenda: kg que
--     entrou, kg convertido em produtos, kg vendido, kg em estoque nos produtos
--     e o granel restante (entrada − convertido), mais o custo por kg.
--
-- Aditiva. Depende da 0210 do catálogo e da 0043 da loja.
-- ============================================================

alter table store_products
  add column if not exists source_item_id uuid references document_items (id) on delete set null;

create index if not exists store_products_source_item_idx
  on store_products (source_item_id) where source_item_id is not null;

create or replace function store_link_product_source_document()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.source_item_id is not null then
    insert into document_store_products (owner_id, document_id, product_id)
    select new.owner_id, di.document_id, new.id
    from document_items di
    where di.id = new.source_item_id
    on conflict (document_id, product_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists store_products_link_source_document on store_products;
create trigger store_products_link_source_document
  after insert or update of source_item_id on store_products
  for each row execute function store_link_product_source_document();

-- ------------------------------------------------------------
-- Posição atual por linha de revenda das notas de entrada da loja.
-- "Convertido" = unidades já cadastradas dos produtos da linha (em estoque +
-- vendidas) × peso unitário (g, ou quilates × 0,2 g). Produto sem peso não entra
-- nos kg e é contado em `products_without_weight`.
-- ------------------------------------------------------------
create or replace function store_fiscal_lines()
returns table (
  item_id uuid,
  document_id uuid,
  event_date date,
  doc_label text,
  description text,
  material_name text,
  entry_kg numeric,
  amount numeric,
  cost_per_kg numeric,
  products_count integer,
  products_without_weight integer,
  allocated_kg numeric,
  sold_kg numeric,
  stock_kg numeric,
  bulk_kg numeric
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
    case when li.net_weight_kg > 0 then coalesce(li.total, 0) / li.net_weight_kg end,
    coalesce(pp.n, 0),
    coalesce(pp.n_without_weight, 0),
    coalesce(pp.allocated, 0),
    coalesce(pp.sold, 0),
    coalesce(pp.stock, 0),
    li.net_weight_kg - coalesce(pp.allocated, 0)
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
