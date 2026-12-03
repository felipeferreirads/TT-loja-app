-- ============================================================
-- 0047_product_costs.sql — custos adicionais do produto e custo na venda.
--
--   * `store_product_costs`: gastos depois da compra (preparação, base,
--     embalagem...), com valor POR UNIDADE em R$.
--   * `store_sale_items.unit_cost`: custo total da unidade no momento da venda
--     (aquisição + adicionais), preenchido por gatilho. Nas vendas existentes
--     recebe o custo de aquisição atual do produto, como aproximação.
--
-- Aditiva: cria tabela, coluna e gatilho; o único `update` preenche a coluna nova.
-- ============================================================

create table if not exists store_product_costs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id),
  product_id uuid not null references store_products (id) on delete cascade,
  category text not null default 'other'
    check (category in ('preparation', 'lapidary', 'base', 'packaging', 'certificate', 'transport', 'other')),
  description text,
  amount numeric(12, 2) not null check (amount >= 0),
  cost_date date not null default current_date,
  supplier_id uuid references suppliers (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists store_product_costs_product_idx on store_product_costs (product_id);

alter table store_product_costs enable row level security;
alter table store_product_costs force row level security;
drop policy if exists owner_all on store_product_costs;
create policy owner_all on store_product_costs
  for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop trigger if exists store_product_costs_updated_at on store_product_costs;
create trigger store_product_costs_updated_at before update on store_product_costs
  for each row execute function set_updated_at();

alter table store_sale_items add column if not exists unit_cost numeric(12, 2);

update store_sale_items si
set unit_cost = p.cost_price
from store_products p
where p.id = si.product_id and si.unit_cost is null and p.cost_price is not null;

-- Gatilho em vez de recriar `create_store_sale`: vale para qualquer inserção.
create or replace function store_sale_item_set_unit_cost() returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_base numeric;
  v_extra numeric;
begin
  if new.unit_cost is null then
    select cost_price into v_base from store_products where id = new.product_id;
    select sum(amount) into v_extra from store_product_costs where product_id = new.product_id;
    if v_base is not null or v_extra is not null then
      new.unit_cost := coalesce(v_base, 0) + coalesce(v_extra, 0);
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists store_sale_items_unit_cost on store_sale_items;
create trigger store_sale_items_unit_cost before insert on store_sale_items
  for each row execute function store_sale_item_set_unit_cost();
