import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useConfirm } from '../../components/DialogProvider'
import { CloseIcon, CurrencyCircleIcon, PlusIcon, TrashIcon } from '../../components/icons'
import { NumberInput } from '../../components/NumberInput'
import { OptionSelect } from '../../components/OptionSelect'
import { SearchSelect } from '../../components/SearchSelect'
import { formatMoney } from '../../lib/format'
import type { StoreProductCost, StoreProductCostCategory } from '../../types/db'
import { fetchSuppliers } from '../suppliers/api'
import { Section } from './form/Field'
import { PRODUCT_COST_LABELS, deleteProductCost, extraCost, fetchProductCosts, productCostsKey, saveProductCost } from './productCosts'

const formatDay = (iso: string) => iso.split('-').reverse().join('/')

/** Gastos depois da compra, por unidade. Cada lançamento é gravado na hora. */
export function ProductCostsSection({ productId, acquisitionCost }: { productId: string; acquisitionCost: number | null }) {
  const confirm = useConfirm()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<StoreProductCost | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { data: costs, error: loadError } = useQuery({ queryKey: productCostsKey(productId), queryFn: () => fetchProductCosts(productId) })
  const reload = () => queryClient.invalidateQueries({ queryKey: productCostsKey(productId) })
  const extra = extraCost(costs)

  const remove = async (cost: StoreProductCost) => {
    if (!(await confirm('Excluir este custo? As vendas já registradas não são alteradas.', { danger: true }))) return
    try {
      await deleteProductCost(cost.id)
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao excluir o custo.')
    }
  }

  return (
    <Section title="Custos adicionais" icon={<CurrencyCircleIcon />}>
      <p className="text-xs text-stone-500">Gastos depois da compra, com valor por unidade. Vendas já registradas mantêm o custo da data da venda.</p>
      {(error || loadError) && <p className="text-sm text-red-400">{error ?? 'Falha ao carregar os custos.'}</p>}

      {costs && costs.length > 0 && (
        <ul className="divide-y divide-stone-800 overflow-hidden rounded-lg border border-stone-800">
          {costs.map((c) => (
            <li key={c.id} className="flex items-center gap-2 px-3 py-1 text-sm">
              <button type="button" onClick={() => setEditing(c)} className="flex min-h-9 min-w-0 flex-1 items-center gap-2 text-left" title="Editar custo">
                <span className="min-w-0 flex-1 truncate text-stone-200">
                  {PRODUCT_COST_LABELS[c.category]}
                  {c.description && <span className="text-stone-500"> · {c.description}</span>}
                </span>
                <span className="shrink-0 text-xs text-stone-500">{formatDay(c.cost_date)}</span>
                <span className="shrink-0 tabular-nums text-stone-100">{formatMoney(c.amount)}</span>
              </button>
              <button
                type="button"
                onClick={() => void remove(c)}
                className="rounded p-1 text-stone-400 transition hover:bg-stone-800 hover:text-red-400"
                title="Excluir custo"
                aria-label="Excluir custo"
              >
                <TrashIcon />
              </button>
            </li>
          ))}
        </ul>
      )}

      {extra != null && (
        <dl className="space-y-1 rounded-lg bg-stone-950 p-3 text-sm">
          {(
            [
              ['Custo de aquisição', acquisitionCost],
              ['Custos adicionais', extra],
              ['Custo total por unidade', (acquisitionCost ?? 0) + extra],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="flex justify-between">
              <dt className="text-stone-400">{label}</dt>
              <dd className="tabular-nums text-stone-100">{value == null ? '—' : formatMoney(value)}</dd>
            </div>
          ))}
        </dl>
      )}

      <button type="button" onClick={() => setEditing('new')} className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-sm">
        <PlusIcon className="h-4 w-4" />
        Adicionar custo
      </button>

      {editing && (
        <CostDialog
          productId={productId}
          cost={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null)
            void reload()
          }}
        />
      )}
    </Section>
  )
}

function CostDialog({
  productId,
  cost,
  onClose,
  onDone,
}: {
  productId: string
  cost: StoreProductCost | null
  onClose: () => void
  onDone: () => void
}) {
  const [category, setCategory] = useState<StoreProductCostCategory>(cost?.category ?? 'preparation')
  const [description, setDescription] = useState(cost?.description ?? '')
  const [amount, setAmount] = useState(cost?.amount.toString() ?? '')
  const [date, setDate] = useState(cost?.cost_date ?? new Date().toLocaleDateString('en-CA'))
  const [supplierId, setSupplierId] = useState(cost?.supplier_id ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { data: suppliers } = useQuery({ queryKey: ['suppliers'], queryFn: fetchSuppliers })

  const value = amount.trim() ? Number(amount.replace(',', '.')) : NaN
  const valid = Number.isFinite(value) && value >= 0 && !!date

  const save = async () => {
    setBusy(true)
    setError(null)
    try {
      await saveProductCost(
        { product_id: productId, category, description: description.trim() || null, amount: value, cost_date: date, supplier_id: supplierId || null },
        cost?.id,
      )
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao salvar o custo.')
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div className="w-full max-w-md space-y-4 rounded-xl bg-stone-900 p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-stone-100">{cost ? 'Editar custo' : 'Adicionar custo'}</h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="tap-icon">
            <CloseIcon />
          </button>
        </div>
        <label className="block">
          <span className="mb-1 block text-xs text-stone-400">Categoria</span>
          <OptionSelect
            value={category}
            ariaLabel="Categoria"
            options={Object.entries(PRODUCT_COST_LABELS).map(([v, label]) => ({ value: v, label }))}
            onChange={(v) => setCategory(v as StoreProductCostCategory)}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-stone-400">Descrição</span>
          <input value={description} onChange={(e) => setDescription(e.target.value)} className="input" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block text-xs text-stone-400">Valor por unidade (R$)</span>
            <NumberInput min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="input" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-stone-400">Data</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" />
          </label>
        </div>
        <label className="block">
          <span className="mb-1 block text-xs text-stone-400">Fornecedor (opcional)</span>
          <SearchSelect
            items={(suppliers ?? []).map((s) => ({ id: s.id, label: s.name }))}
            value={supplierId}
            onChange={setSupplierId}
            placeholder="Digite para buscar um fornecedor…"
            emptyText="Nenhum fornecedor encontrado."
          />
        </label>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <div className="flex gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="btn-secondary flex-1">
            Cancelar
          </button>
          <button type="button" onClick={() => void save()} disabled={!valid || busy} className="btn-primary flex-1">
            {busy ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </div>
    </div>
  )
}
