// Custos da compra em linhas (`document_costs`, 0212). Lógica pura.
// Cópia idêntica em `loja-app/src/features/documents/costs.ts`.

import type { Document, DocumentCost, DocumentCostCategory } from '../../types/db'

export const COST_CATEGORIES: DocumentCostCategory[] = ['goods', 'freight', 'insurance', 'tax', 'fee', 'service', 'discount', 'other']

/** Linha como o formulário a edita (texto nos campos numéricos). */
export interface CostRow {
  id: string
  category: DocumentCostCategory
  description: string
  amount: string
  currency: string
  /** Reais por 1 unidade da moeda; ignorado em BRL. */
  exchange_rate: string
  in_product_cost: boolean
}

export type DocumentCostInput = Pick<
  DocumentCost,
  'id' | 'category' | 'description' | 'amount' | 'currency' | 'exchange_rate' | 'in_product_cost'
>

const round2 = (n: number) => Math.round(n * 100) / 100

const num = (s: string) => {
  if (s.trim() === '') return null
  const n = Number(s.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

export const newCostRow = (category: DocumentCostCategory = 'other', amount: number | null = null, currency = 'BRL'): CostRow => ({
  id: crypto.randomUUID(),
  category,
  description: '',
  amount: amount == null ? '' : amount.toString(),
  currency,
  exchange_rate: '',
  in_product_cost: true,
})

export const costRowFrom = (c: DocumentCost): CostRow => ({
  id: c.id,
  category: c.category,
  description: c.description ?? '',
  amount: c.amount?.toString() ?? '',
  currency: c.currency,
  exchange_rate: c.exchange_rate?.toString() ?? '',
  in_product_cost: c.in_product_cost,
})

export const costRowFilled = (r: CostRow) => r.amount.trim() !== '' || r.description.trim() !== ''

/** Linhas preenchidas no formato do banco. */
export function costInputs(rows: CostRow[]): DocumentCostInput[] {
  return rows.filter(costRowFilled).map((r) => ({
    id: r.id,
    category: r.category,
    description: r.description.trim() || null,
    amount: num(r.amount),
    currency: r.currency || 'BRL',
    exchange_rate: r.currency === 'BRL' ? null : num(r.exchange_rate),
    in_product_cost: r.in_product_cost,
  }))
}

/** Linhas de um documento sem linhas gravadas: derivadas do resumo (0201) ou as duas iniciais, vazias. */
export function costRowsFromSummary(
  d: Pick<Document, 'goods_amount' | 'freight_amount' | 'fees_amount' | 'amounts_currency'> | null,
): CostRow[] {
  const currency = d?.amounts_currency || 'BRL'
  const rows: CostRow[] = []
  if (d?.goods_amount != null) rows.push(newCostRow('goods', d.goods_amount, currency))
  if (d?.freight_amount != null) rows.push(newCostRow('freight', d.freight_amount, currency))
  if (d?.fees_amount != null) rows.push(newCostRow('tax', d.fees_amount, currency))
  return rows.length > 0 ? rows : [newCostRow('goods'), newCostRow('freight')]
}

/** Valor da linha em reais; nulo sem valor ou sem câmbio. */
export function costInBrl(c: Pick<DocumentCostInput, 'amount' | 'currency' | 'exchange_rate'>): number | null {
  if (c.amount == null) return null
  if (c.currency === 'BRL') return c.amount
  return c.exchange_rate != null && c.exchange_rate > 0 ? round2(c.amount * c.exchange_rate) : null
}

/** O desconto é digitado como valor positivo e subtraído. */
const signed = (c: Pick<DocumentCostInput, 'category'>, value: number) => (c.category === 'discount' ? -value : value)

export interface CostSummary {
  goods_amount: number | null
  freight_amount: number | null
  fees_amount: number | null
  amounts_currency: string
}

/**
 * Resumo gravado em `documents`: produtos (menos descontos), frete e demais
 * custos. Com uma só moeda nas linhas, o resumo fica nela; com moedas
 * diferentes, fica em reais. Nulo quando falta o câmbio para converter.
 */
export function summarizeCosts(costs: DocumentCostInput[]): CostSummary | null {
  const valued = costs.filter((c) => c.amount != null)
  const currencies = new Set(valued.map((c) => c.currency))
  const single = currencies.size === 1 ? [...currencies][0] : null
  const sums: Record<'goods' | 'freight' | 'fees', number | null> = { goods: null, freight: null, fees: null }
  for (const c of valued) {
    const value = single ? c.amount : costInBrl(c)
    if (value == null) return null
    const key = c.category === 'goods' || c.category === 'discount' ? 'goods' : c.category === 'freight' ? 'freight' : 'fees'
    sums[key] = round2((sums[key] ?? 0) + signed(c, value))
  }
  return { goods_amount: sums.goods, freight_amount: sums.freight, fees_amount: sums.fees, amounts_currency: single ?? 'BRL' }
}

/**
 * Reais a ratear nas linhas da nota: custos marcados como parte do custo dos
 * produtos, sem as linhas de produtos. Nulo quando falta câmbio em alguma.
 */
export function allocatableBrl(costs: DocumentCostInput[]): number | null {
  let total = 0
  for (const c of costs) {
    if (c.category === 'goods' || !c.in_product_cost || c.amount == null) continue
    const value = costInBrl(c)
    if (value == null) return null
    total += signed(c, value)
  }
  return round2(total)
}
