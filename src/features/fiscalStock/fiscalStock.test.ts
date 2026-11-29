import { describe, expect, it } from 'vitest'
import {
  lineOptionLabel,
  shortDocLabel,
  unitCostFromLine,
  adjustmentDescription,
  fiscalPeriod,
  fiscalTotals,
  formatKg,
  inventoryCsv,
  qualityIssues,
  type FiscalStockRow,
} from './fiscalStock'

const row = (over: Partial<FiscalStockRow>): FiscalStockRow => ({
  material_key: 'k',
  material_ref_id: null,
  material_name: 'Ametista',
  ncms: '71031000',
  opening_kg: 0,
  entries_kg: 234.49,
  sales_kg: 1.5,
  adjustments_kg: 2,
  closing_kg: 230.99,
  avg_cost_per_kg: 11,
  stock_value: 2540.89,
  notes_count: 1,
  ...over,
})

describe('fiscalPeriod', () => {
  it('"este ano" vai de 1º de janeiro até hoje', () => {
    expect(fiscalPeriod('year', new Date(2026, 10, 28))).toEqual({ from: '2026-01-01', to: '2026-11-28' })
  })
  it('"ano anterior" é o inventário de 31/12', () => {
    expect(fiscalPeriod('lastYear', new Date(2026, 10, 28))).toEqual({ from: '2025-01-01', to: '2025-12-31' })
  })
  it('"tudo" e "personalizado" não limitam', () => {
    expect(fiscalPeriod('all')).toEqual({ from: null, to: null })
    expect(fiscalPeriod('custom')).toEqual({ from: null, to: null })
  })
})

describe('formatKg', () => {
  it('usa vírgula e até 3 casas', () => {
    expect(formatKg(234.49)).toBe('234,49')
    expect(formatKg(1.2345)).toBe('1,235')
    expect(formatKg(null)).toBe('0,00')
  })
})

describe('fiscalTotals', () => {
  it('soma as colunas de todos os materiais', () => {
    const t = fiscalTotals([row({}), row({ closing_kg: 10, stock_value: 100, entries_kg: 10, sales_kg: 0, adjustments_kg: 0 })])
    expect(t.closing_kg).toBeCloseTo(240.99)
    expect(t.entries_kg).toBeCloseTo(244.49)
    expect(t.stock_value).toBeCloseTo(2640.89)
  })
})

describe('qualityIssues', () => {
  it('lista só o que não é zero, no singular e no plural', () => {
    const issues = qualityIssues({
      lines_without_destination: 1,
      lines_without_material: 0,
      lines_without_weight: 3,
      sale_items_without_weight: 0,
      sale_items_without_material: 0,
    })
    expect(issues).toEqual(['1 linha de nota sem destino definido', '3 linhas de revenda sem peso em kg'])
  })
  it('sem dados ou sem pendência devolve lista vazia', () => {
    expect(qualityIssues(null)).toEqual([])
  })
})

describe('adjustmentDescription', () => {
  it('troca o código do motivo pelo rótulo e mantém a observação', () => {
    expect(adjustmentDescription('breakage · caiu no transporte')).toBe('Quebra · caiu no transporte')
    expect(adjustmentDescription('processing')).toBe('Beneficiamento (corte e polimento)')
  })
  it('mantém texto desconhecido', () => {
    expect(adjustmentDescription('outro')).toBe('outro')
  })
})

describe('inventoryCsv', () => {
  it('gera cabeçalho, uma linha por material e o total, com vírgula decimal', () => {
    const lines = inventoryCsv([row({})]).split('\r\n')
    expect(lines[0].startsWith('Material;NCM;Saldo inicial (kg)')).toBe(true)
    expect(lines[1]).toBe('Ametista;71031000;0,000;234,490;1,500;2,000;230,990;11,0000;2540,89;1')
    expect(lines[2].startsWith('Total;')).toBe(true)
  })
})

describe('unitCostFromLine', () => {
  it('multiplica o custo por kg pelo peso unitário em gramas', () => {
    expect(unitCostFromLine(11, 500, null)).toBe(5.5)
    expect(unitCostFromLine(11, 1234, null)).toBe(13.57)
  })
  it('usa quilates (× 0,2 g) quando não há peso em gramas', () => {
    expect(unitCostFromLine(1000, null, 10)).toBe(2)
  })
  it('devolve nulo sem custo por kg ou sem peso', () => {
    expect(unitCostFromLine(null, 500, null)).toBeNull()
    expect(unitCostFromLine(11, null, null)).toBeNull()
    expect(unitCostFromLine(11, 0, 0)).toBeNull()
  })
})

describe('rótulos de linha', () => {
  it('shortDocLabel mantém só o número da nota', () => {
    expect(shortDocLabel('NF 007966 · BORTOLUZZI LTDA')).toBe('NF 007966')
    expect(shortDocLabel('NF s/n')).toBe('NF s/n')
  })
  it('lineOptionLabel junta nota, material e peso', () => {
    expect(lineOptionLabel({ doc_label: 'NF 007966 · BORTOLUZZI LTDA', material_name: 'Ametista', entry_kg: 234.49 })).toBe(
      'NF 007966 · Ametista · 234,49 kg',
    )
  })
})
