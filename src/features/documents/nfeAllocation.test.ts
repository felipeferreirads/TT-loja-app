import { describe, expect, it } from 'vitest'
import { allocateExtras, landedCost } from './nfeAllocation'

describe('allocateExtras', () => {
  it('divide pelo valor das linhas', () => {
    expect(allocateExtras([{ total: 600, weightKg: null }, { total: 400, weightKg: null }], 100, 'value')).toEqual([60, 40])
  })

  it('divide pelo peso em kg', () => {
    expect(allocateExtras([{ total: 100, weightKg: 30 }, { total: 900, weightKg: 10 }], 80, 'weight')).toEqual([60, 20])
  })

  it('a soma das partes é exatamente o valor rateado (sobra vai para a maior base)', () => {
    const shares = allocateExtras([{ total: 100, weightKg: null }, { total: 100, weightKg: null }, { total: 100, weightKg: null }], 100, 'value')!
    expect(shares.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 10)
    expect(shares).toEqual([33.34, 33.33, 33.33])
  })

  it('não rateia sem linhas, com base zerada ou com linha sem a base escolhida', () => {
    expect(allocateExtras([], 10, 'value')).toBeNull()
    expect(allocateExtras([{ total: 0, weightKg: 0 }], 10, 'value')).toBeNull()
    expect(allocateExtras([{ total: 10, weightKg: null }, { total: 10, weightKg: 2 }], 10, 'weight')).toBeNull()
    expect(allocateExtras([{ total: null, weightKg: 1 }], 10, 'value')).toBeNull()
  })
})

describe('landedCost', () => {
  it('soma acréscimos e abate o desconto', () => {
    expect(landedCost({ total: 1000, discount: 20, freight: 50, ipi: 15, icmsSt: 30 })).toBe(1075)
  })
  it('sem acréscimos é o valor da linha', () => {
    expect(landedCost({ total: 2579.39 })).toBe(2579.39)
  })
})
