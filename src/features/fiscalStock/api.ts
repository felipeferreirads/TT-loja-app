import { supabase } from '../../lib/supabase'
import { lookupMineral } from '../../lib/mineralReference'
import type { AdjustmentReason, FiscalEvent, FiscalLine, FiscalQuality, FiscalStockRow } from './fiscalStock'

// Funções e tabela da migration 0043 (`store_fiscal_stock*`, `store_stock_adjustments`).
// O PostgREST devolve `numeric` como número; `Number()` garante isso mesmo se vier texto.
const n = (v: unknown) => (v == null ? 0 : Number(v))

export async function fetchFiscalStock(from: string | null, to: string | null): Promise<FiscalStockRow[]> {
  const { data, error } = await supabase.rpc('store_fiscal_stock', { p_from: from, p_to: to })
  if (error) throw new Error(`Falha ao carregar o estoque fiscal: ${error.message}`)
  return (data as Record<string, unknown>[]).map((r) => ({
    material_key: r.material_key as string,
    material_ref_id: (r.material_ref_id as string | null) ?? null,
    material_name: r.material_name as string,
    ncms: (r.ncms as string | null) ?? null,
    opening_kg: n(r.opening_kg),
    entries_kg: n(r.entries_kg),
    sales_kg: n(r.sales_kg),
    adjustments_kg: n(r.adjustments_kg),
    closing_kg: n(r.closing_kg),
    avg_cost_per_kg: r.avg_cost_per_kg == null ? null : n(r.avg_cost_per_kg),
    stock_value: n(r.stock_value),
    notes_count: n(r.notes_count),
  }))
}

export async function fetchFiscalDetail(key: string, from: string | null, to: string | null): Promise<FiscalEvent[]> {
  const { data, error } = await supabase.rpc('store_fiscal_stock_detail', { p_key: key, p_from: from, p_to: to })
  if (error) throw new Error(`Falha ao carregar os movimentos: ${error.message}`)
  return (data as Record<string, unknown>[]).map((r) => ({
    kind: r.kind as FiscalEvent['kind'],
    event_date: r.event_date as string,
    description: (r.description as string) ?? '',
    kg: r.kg == null ? null : n(r.kg),
    amount: n(r.amount),
    entity_id: (r.entity_id as string | null) ?? null,
  }))
}

/** Chave do cache das linhas de origem (usada também pelo formulário de produto). */
export const FISCAL_LINES_KEY = ['fiscal-lines'] as const

export async function fetchFiscalLines(): Promise<FiscalLine[]> {
  const { data, error } = await supabase.rpc('store_fiscal_lines')
  if (error) throw new Error(`Falha ao carregar as linhas das notas: ${error.message}`)
  return (data as Record<string, unknown>[]).map((r) => ({
    item_id: r.item_id as string,
    document_id: r.document_id as string,
    event_date: r.event_date as string,
    doc_label: (r.doc_label as string) ?? '',
    description: (r.description as string) ?? '',
    material_name: (r.material_name as string) ?? 'Sem material',
    entry_kg: n(r.entry_kg),
    goods_amount: n(r.goods_amount),
    amount: n(r.amount),
    cost_per_kg: r.cost_per_kg == null ? null : n(r.cost_per_kg),
    products_count: n(r.products_count),
    products_without_weight: n(r.products_without_weight),
    allocated_kg: n(r.allocated_kg),
    sold_kg: n(r.sold_kg),
    stock_kg: n(r.stock_kg),
    bulk_kg: n(r.bulk_kg),
    product_code: (r.product_code as string | null) ?? null,
    ncm: (r.ncm as string | null) ?? null,
    supplier_id: (r.supplier_id as string | null) ?? null,
    supplier_storefront_id: (r.supplier_storefront_id as string | null) ?? null,
  }))
}

export async function fetchFiscalQuality(): Promise<FiscalQuality> {
  const { data, error } = await supabase.rpc('store_fiscal_quality')
  if (error) throw new Error(`Falha ao verificar os dados: ${error.message}`)
  const r = ((data as Record<string, unknown>[])[0] ?? {}) as Record<string, unknown>
  return {
    lines_without_destination: n(r.lines_without_destination),
    lines_without_material: n(r.lines_without_material),
    lines_without_weight: n(r.lines_without_weight),
    sale_items_without_weight: n(r.sale_items_without_weight),
    sale_items_without_material: n(r.sale_items_without_material),
  }
}

export interface StockAdjustmentInput {
  adjustment_date: string
  material_label: string
  weight_kg: number
  reason: AdjustmentReason
  notes: string | null
}

/** Registra uma baixa de peso; tenta ligar o material à espécie/variedade do Atlas Mineral. */
export async function createStockAdjustment(input: StockAdjustmentInput): Promise<void> {
  const label = input.material_label.trim()
  const ref = label ? ((await lookupMineral(label).catch(() => null))?.id ?? null) : null
  const { error } = await supabase.from('store_stock_adjustments').insert({
    adjustment_date: input.adjustment_date,
    material_ref_id: ref,
    material_label: label || null,
    weight_kg: input.weight_kg,
    reason: input.reason,
    notes: input.notes,
  })
  if (error) throw new Error(`Falha ao registrar a baixa: ${error.message}`)
}

export async function deleteStockAdjustment(id: string): Promise<void> {
  const { error } = await supabase.from('store_stock_adjustments').delete().eq('id', id)
  if (error) throw new Error(`Falha ao excluir a baixa: ${error.message}`)
}
