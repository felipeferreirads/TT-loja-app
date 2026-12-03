import type { StoreItemKind, StoreProduct } from '../../types/db'
import { lotExcludedIds } from '../../lib/lotExclusions'
import { totalCost } from '../products/totalCost'

// Estatísticas dos itens em estoque. Custo, preço e peso são POR UNIDADE e
// entram multiplicados pela quantidade. Lote e peças não somam em dobro.

export interface KindRow {
  kind: StoreItemKind
  products: number
  units: number
  cost: number
  sale: number
  weightG: number
}

export interface PendingGroup {
  key: 'cost' | 'price' | 'weight' | 'photo'
  products: StoreProduct[]
}

export interface ItemStats {
  products: number
  units: number
  cost: number
  sale: number
  /** Só sobre os itens que têm custo E preço, para não inflar a margem. */
  margin: number
  weightG: number
  byKind: KindRow[]
  byCountry: Map<string, number>
  pending: PendingGroup[]
}

const unitWeightG = (p: StoreProduct): number | null => p.weight_g ?? (p.weight_ct != null ? p.weight_ct * 0.2 : null)

/** `photoIds` ausente (capas ainda carregando) omite a pendência de foto. */
export function computeItemStats(all: StoreProduct[], photoIds?: Set<string>): ItemStats {
  const inStock = all.filter((p) => p.disposition === 'in_stock' && p.stock_quantity > 0)

  const totalOf = (unit: (p: StoreProduct) => number | null) => (p: StoreProduct) => {
    const value = unit(p)
    return value == null ? null : value * p.stock_quantity
  }
  const costOf = totalOf(totalCost)
  const saleOf = totalOf((p) => (p.sale_price > 0 ? p.sale_price : null))
  const weightOf = totalOf(unitWeightG)

  const noCost = lotExcludedIds(inStock, costOf)
  const noSale = lotExcludedIds(inStock, saleOf)
  const noWeight = lotExcludedIds(inStock, weightOf, { piecesCanExceed: true })
  // Margem: mesma decisão de lote para custo e preço, senão compara conjuntos diferentes.
  const marginOf = (p: StoreProduct) => {
    const cost = costOf(p)
    const sale = saleOf(p)
    return cost == null || sale == null ? null : sale - cost
  }
  const noMargin = lotExcludedIds(inStock, marginOf)

  const kinds = new Map<StoreItemKind, KindRow>()
  const byCountry = new Map<string, number>()
  let margin = 0
  for (const p of inStock) {
    const row = kinds.get(p.kind) ?? { kind: p.kind, products: 0, units: 0, cost: 0, sale: 0, weightG: 0 }
    row.products += 1
    row.units += p.stock_quantity
    if (!noCost.has(p.id)) row.cost += costOf(p) ?? 0
    if (!noSale.has(p.id)) row.sale += saleOf(p) ?? 0
    if (!noWeight.has(p.id)) row.weightG += weightOf(p) ?? 0
    if (!noMargin.has(p.id)) margin += marginOf(p) ?? 0
    kinds.set(p.kind, row)

    if (p.origin_country) {
      const code = p.origin_country.toUpperCase()
      byCountry.set(code, (byCountry.get(code) ?? 0) + 1)
    }
  }

  const byKind = [...kinds.values()].sort((a, b) => b.products - a.products)
  const sum = (pick: (row: KindRow) => number) => byKind.reduce((total, row) => total + pick(row), 0)

  // Peça coberta pelo valor do lote não é pendência.
  const pending: PendingGroup[] = [
    { key: 'cost', products: inStock.filter((p) => costOf(p) == null && !noCost.has(p.id)) },
    { key: 'price', products: inStock.filter((p) => saleOf(p) == null && !noSale.has(p.id)) },
    { key: 'weight', products: inStock.filter((p) => weightOf(p) == null && !noWeight.has(p.id)) },
    ...(photoIds ? [{ key: 'photo' as const, products: inStock.filter((p) => !photoIds.has(p.id)) }] : []),
  ]

  return {
    products: inStock.length,
    units: sum((r) => r.units),
    cost: sum((r) => r.cost),
    sale: sum((r) => r.sale),
    margin,
    weightG: sum((r) => r.weightG),
    byKind,
    byCountry,
    pending,
  }
}
