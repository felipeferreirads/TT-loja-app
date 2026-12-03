import { describe, expect, it } from 'vitest'
import type { StoreProduct } from '../../types/db'
import { computeItemStats } from './itemStats'

const product = (id: string, over: Partial<StoreProduct> = {}) =>
  ({
    id,
    kind: 'mineral',
    disposition: 'in_stock',
    stock_quantity: 1,
    parent_id: null,
    cost_price: null,
    sale_price: 0,
    weight_g: null,
    weight_ct: null,
    origin_country: null,
    ...over,
  }) as StoreProduct

describe('computeItemStats', () => {
  it('multiplica por quantidade e ignora o que não está em estoque', () => {
    const stats = computeItemStats([
      product('a', { stock_quantity: 3, cost_price: 10, sale_price: 25, weight_g: 100 }),
      product('b', { stock_quantity: 0, cost_price: 99, sale_price: 99 }),
    ])
    expect(stats).toMatchObject({ products: 1, units: 3, cost: 30, sale: 75, margin: 45, weightG: 300 })
  })

  it('lote e peças não somam em dobro', () => {
    const stats = computeItemStats([
      product('lote', { cost_price: 100 }),
      product('p1', { parent_id: 'lote', cost_price: 40 }),
      product('p2', { parent_id: 'lote' }),
    ])
    expect(stats.cost).toBe(100)
    expect(stats.pending.find((g) => g.key === 'cost')!.products).toEqual([])
  })
})
