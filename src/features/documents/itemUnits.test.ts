import { describe, expect, it } from 'vitest'
import { isMassUnit, normalizeUnit, weightKgFromUnit } from './itemUnits'

describe('normalizeUnit', () => {
  it('normaliza maiúsculas, espaços e pontos', () => {
    expect(normalizeUnit(' kg ')).toBe('KG')
    expect(normalizeUnit('p.c')).toBe('PC')
  })
  it('converte apelidos comuns da NF-e para a unidade da lista', () => {
    expect(normalizeUnit('KGS')).toBe('KG')
    expect(normalizeUnit('Und')).toBe('UN')
    expect(normalizeUnit('GR')).toBe('G')
    expect(normalizeUnit('M²')).toBe('M2')
  })
  it('mantém uma unidade desconhecida e devolve nulo para vazio', () => {
    expect(normalizeUnit('FARDO')).toBe('FARDO')
    expect(normalizeUnit('  ')).toBeNull()
    expect(normalizeUnit(null)).toBeNull()
  })
})

describe('weightKgFromUnit', () => {
  it('converte as unidades de massa para quilos', () => {
    expect(weightKgFromUnit('KG', 234.49)).toBe(234.49)
    expect(weightKgFromUnit('G', 1500)).toBe(1.5)
    expect(weightKgFromUnit('TON', 2)).toBe(2000)
    expect(weightKgFromUnit('CT', 5000)).toBe(1)
  })
  it('devolve nulo para unidade que não é de massa ou sem quantidade', () => {
    expect(weightKgFromUnit('UN', 10)).toBeNull()
    expect(weightKgFromUnit('KG', null)).toBeNull()
    expect(weightKgFromUnit(null, 3)).toBeNull()
  })
  it('isMassUnit reconhece só as unidades de massa', () => {
    expect(isMassUnit('KG')).toBe(true)
    expect(isMassUnit('PC')).toBe(false)
  })
})
