import { describe, expect, it } from 'vitest'
import { totalCost } from './totalCost'

describe('totalCost', () => {
  it('soma aquisição e adicionais', () => {
    expect(totalCost({ cost_price: 10.1, costs: [{ amount: 2.5 }, { amount: 0.2 }] })).toBe(12.8)
  })

  it('aceita só um dos lados e devolve nulo sem nenhum', () => {
    expect(totalCost({ cost_price: null, costs: [{ amount: 3 }] })).toBe(3)
    expect(totalCost({ cost_price: 5 })).toBe(5)
    expect(totalCost({ cost_price: null, costs: [] })).toBeNull()
  })
})
