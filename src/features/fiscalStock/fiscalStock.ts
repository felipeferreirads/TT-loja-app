// Lógica pura do painel "Estoque fiscal" (sem I/O): tipos das funções da
// migration 0043, períodos, formatação e CSV do inventário.
import { toCsv } from '../products/export/csv'

/** Linha de `store_fiscal_stock(p_from, p_to)`: saldo de um material no período. */
export interface FiscalStockRow {
  material_key: string
  material_ref_id: string | null
  material_name: string
  ncms: string | null
  opening_kg: number
  entries_kg: number
  sales_kg: number
  adjustments_kg: number
  closing_kg: number
  avg_cost_per_kg: number | null
  stock_value: number
  notes_count: number
}

/** Evento de `store_fiscal_stock_detail`: entrada (nota), venda ou baixa. */
export interface FiscalEvent {
  kind: 'entry' | 'sale' | 'adjustment'
  event_date: string
  description: string
  kg: number | null
  amount: number
  entity_id: string | null
}

/** Linha de `store_fiscal_quality()`: contagens de dado faltando. */
export interface FiscalQuality {
  lines_without_destination: number
  lines_without_material: number
  lines_without_weight: number
  sale_items_without_weight: number
  sale_items_without_material: number
}

export const ADJUSTMENT_REASONS = ['loss', 'breakage', 'sample', 'donation', 'own_use', 'to_collection', 'processing'] as const
export type AdjustmentReason = (typeof ADJUSTMENT_REASONS)[number]

export const ADJUSTMENT_REASON_LABELS: Record<AdjustmentReason, string> = {
  loss: 'Perda',
  breakage: 'Quebra',
  sample: 'Amostra',
  donation: 'Doação',
  own_use: 'Uso próprio',
  to_collection: 'Transferência para a coleção',
  processing: 'Beneficiamento (corte e polimento)',
}

/** A descrição de uma baixa vem como "codigo · observação"; troca o código pelo rótulo. */
export function adjustmentDescription(description: string): string {
  const [code, ...rest] = description.split(' · ')
  const label = ADJUSTMENT_REASON_LABELS[code as AdjustmentReason]
  return label ? [label, ...rest].join(' · ') : description
}

export type FiscalPeriodPreset = 'year' | 'lastYear' | 'all' | 'custom'

export const FISCAL_PERIOD_LABELS: Record<FiscalPeriodPreset, string> = {
  year: 'Este ano',
  lastYear: 'Ano anterior (inventário em 31/12)',
  all: 'Tudo',
  custom: 'Personalizado',
}

const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`

/** Datas `YYYY-MM-DD` do período; nulo = sem limite. `custom` não calcula nada (vêm dos campos de data). */
export function fiscalPeriod(preset: FiscalPeriodPreset, today = new Date()): { from: string | null; to: string | null } {
  const y = today.getFullYear()
  switch (preset) {
    case 'year':
      return { from: iso(y, 1, 1), to: iso(y, today.getMonth() + 1, today.getDate()) }
    case 'lastYear':
      return { from: iso(y - 1, 1, 1), to: iso(y - 1, 12, 31) }
    default:
      return { from: null, to: null }
  }
}

/** Quilos com até 3 casas, no formato brasileiro. */
export function formatKg(value: number | null | undefined): string {
  return (value ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 3 })
}

export interface FiscalTotals {
  opening_kg: number
  entries_kg: number
  sales_kg: number
  adjustments_kg: number
  closing_kg: number
  stock_value: number
}

export function fiscalTotals(rows: FiscalStockRow[]): FiscalTotals {
  const sum = (pick: (r: FiscalStockRow) => number) => rows.reduce((acc, r) => acc + pick(r), 0)
  return {
    opening_kg: sum((r) => r.opening_kg),
    entries_kg: sum((r) => r.entries_kg),
    sales_kg: sum((r) => r.sales_kg),
    adjustments_kg: sum((r) => r.adjustments_kg),
    closing_kg: sum((r) => r.closing_kg),
    stock_value: sum((r) => r.stock_value),
  }
}

/** Contagens de dado faltando que não são zero, já com o texto para o aviso. */
export function qualityIssues(q: FiscalQuality | null): string[] {
  if (!q) return []
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
  const issues: string[] = []
  if (q.lines_without_destination > 0)
    issues.push(plural(q.lines_without_destination, 'linha de nota sem destino definido', 'linhas de nota sem destino definido'))
  if (q.lines_without_material > 0)
    issues.push(plural(q.lines_without_material, 'linha de revenda sem material', 'linhas de revenda sem material'))
  if (q.lines_without_weight > 0)
    issues.push(plural(q.lines_without_weight, 'linha de revenda sem peso em kg', 'linhas de revenda sem peso em kg'))
  if (q.sale_items_without_weight > 0)
    issues.push(plural(q.sale_items_without_weight, 'item vendido sem peso no produto', 'itens vendidos sem peso no produto'))
  if (q.sale_items_without_material > 0)
    issues.push(plural(q.sale_items_without_material, 'item vendido sem mineral no produto', 'itens vendidos sem mineral no produto'))
  return issues
}

const num = (value: number | null | undefined, digits: number) => (value == null ? '' : value.toFixed(digits).replace('.', ','))

/** CSV do inventário por material (separador `;`, números com vírgula), para o contador. */
export function inventoryCsv(rows: FiscalStockRow[]): string {
  const headers = [
    'Material',
    'NCM',
    'Saldo inicial (kg)',
    'Entradas (kg)',
    'Saídas por venda (kg)',
    'Baixas (kg)',
    'Saldo final (kg)',
    'Custo médio (R$/kg)',
    'Valor em estoque (R$)',
    'Notas de entrada',
  ]
  const body = rows.map((r) => [
    r.material_name,
    r.ncms ?? '',
    num(r.opening_kg, 3),
    num(r.entries_kg, 3),
    num(r.sales_kg, 3),
    num(r.adjustments_kg, 3),
    num(r.closing_kg, 3),
    num(r.avg_cost_per_kg, 4),
    num(r.stock_value, 2),
    String(r.notes_count),
  ])
  const t = fiscalTotals(rows)
  body.push(['Total', '', num(t.opening_kg, 3), num(t.entries_kg, 3), num(t.sales_kg, 3), num(t.adjustments_kg, 3), num(t.closing_kg, 3), '', num(t.stock_value, 2), ''])
  return toCsv(headers, body, ';')
}
