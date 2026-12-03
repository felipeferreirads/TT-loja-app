import { supabase } from '../../lib/supabase'
import type { StoreProduct, StoreProductCost, StoreProductCostCategory } from '../../types/db'
import { markProductsChanged } from './productsCache'
import { extraCost } from './totalCost'

export { extraCost }

export const PRODUCT_COST_LABELS: Record<StoreProductCostCategory, string> = {
  preparation: 'Preparação',
  lapidary: 'Lapidação',
  base: 'Base ou suporte',
  packaging: 'Embalagem',
  certificate: 'Certificado ou análise',
  transport: 'Transporte',
  other: 'Outro',
}

export type StoreProductCostInput = Pick<
  StoreProductCost,
  'product_id' | 'category' | 'description' | 'amount' | 'cost_date' | 'supplier_id'
>

export const productCostsKey = (productId: StoreProduct['id']) => ['product-costs', productId] as const

export async function fetchProductCosts(productId: string): Promise<StoreProductCost[]> {
  const { data, error } = await supabase
    .from('store_product_costs')
    .select('*')
    .eq('product_id', productId)
    .order('cost_date')
    .order('created_at')
  if (error) throw error
  return data
}

/** Sem `id` cria o lançamento; com `id` atualiza. */
export async function saveProductCost(input: StoreProductCostInput, id?: string): Promise<void> {
  const { error } = id
    ? await supabase.from('store_product_costs').update(input).eq('id', id)
    : await supabase.from('store_product_costs').insert(input)
  if (error) throw error
  markProductsChanged()
}

export async function deleteProductCost(id: string): Promise<void> {
  const { error } = await supabase.from('store_product_costs').delete().eq('id', id)
  if (error) throw error
  markProductsChanged()
}
