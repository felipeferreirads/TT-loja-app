import { describe, expect, it } from 'vitest'
import { allocatableBrl, summarizeCosts, type DocumentCostInput } from './costs'

const line = (patch: Partial<DocumentCostInput>): DocumentCostInput => ({
  id: 'x',
  category: 'other',
  description: null,
  amount: null,
  currency: 'BRL',
  exchange_rate: null,
  in_product_cost: true,
  ...patch,
})

describe('summarizeCosts', () => {
  it('agrupa em produtos (menos desconto), frete e demais custos', () => {
    expect(
      summarizeCosts([
        line({ category: 'goods', amount: 100 }),
        line({ category: 'discount', amount: 10 }),
        line({ category: 'freight', amount: 20 }),
        line({ category: 'tax', amount: 5.1 }),
        line({ category: 'fee', amount: 2.2 }),
      ]),
    ).toEqual({ goods_amount: 90, freight_amount: 20, fees_amount: 7.3, amounts_currency: 'BRL' })
  })

  it('mantém a moeda quando é única e converte para reais quando há mais de uma', () => {
    expect(summarizeCosts([line({ category: 'goods', amount: 10, currency: 'USD' })])?.amounts_currency).toBe('USD')
    expect(
      summarizeCosts([line({ category: 'goods', amount: 10, currency: 'USD', exchange_rate: 5 }), line({ category: 'tax', amount: 3 })]),
    ).toEqual({ goods_amount: 50, freight_amount: null, fees_amount: 3, amounts_currency: 'BRL' })
  })

  it('devolve nulo sem câmbio para converter', () => {
    expect(summarizeCosts([line({ amount: 10, currency: 'USD' }), line({ amount: 3 })])).toBeNull()
  })
})

describe('allocatableBrl', () => {
  it('ignora produtos e linhas fora do custo', () => {
    expect(
      allocatableBrl([
        line({ category: 'goods', amount: 100 }),
        line({ category: 'freight', amount: 20 }),
        line({ category: 'tax', amount: 9, in_product_cost: false }),
      ]),
    ).toBe(20)
  })
})
