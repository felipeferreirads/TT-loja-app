import { useMemo, useState } from 'react'
import { type StoreProduct } from '../../types/db'
import { useProducts } from '../products/queries'
import { ProductPickerList, useProductPickerPrefs } from '../products/ProductPicker'
import { PickerControls, SelectAllRow } from '../../components/PickerControls'
import { CloseIcon, SearchIcon } from '../../components/icons'

const EMPTY_PRODUCTS: StoreProduct[] = []

/** Modal de seleção de produtos para vincular a um documento, lote ou categoria. */
export function PickProductsDialog({
  excludeIds,
  onCancel,
  onConfirm,
}: {
  excludeIds: string[]
  onCancel: () => void
  onConfirm: (ids: string[]) => void
}) {
  // Cache compartilhado (products/queries.ts): abrir o seletor não relê a lista.
  const productsQuery = useProducts()
  const products = productsQuery.data ?? EMPTY_PRODUCTS
  const error = productsQuery.error ? (productsQuery.error instanceof Error ? productsQuery.error.message : String(productsQuery.error)) : null
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const prefs = useProductPickerPrefs()
  const { sortItems } = prefs

  const visible = useMemo(() => {
    const exclude = new Set(excludeIds)
    const q = query.trim().toLowerCase()
    return sortItems(
      products.filter((p) => {
        if (exclude.has(p.id)) return false
        if (!q) return true
        return [p.name, p.sku, p.minerals?.[0]?.name].some((v) => v?.toLowerCase().includes(q))
      }),
    )
  }, [products, excludeIds, query, sortItems])

  const allSelected = visible.length > 0 && visible.every((p) => selected.has(p.id))
  const someSelected = visible.some((p) => selected.has(p.id))

  const toggle = (p: StoreProduct) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(p.id)) next.delete(p.id)
      else next.add(p.id)
      return next
    })

  const toggleAll = () =>
    setSelected((prev) => {
      const next = new Set(prev)
      for (const p of visible) {
        if (allSelected) next.delete(p.id)
        else next.add(p.id)
      }
      return next
    })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="flex max-h-[85dvh] w-full max-w-2xl flex-col rounded-xl border border-stone-800 bg-stone-900">
        <header className="flex items-center justify-between border-b border-stone-800 p-4">
          <h2 className="font-medium text-stone-100">Vincular produtos</h2>
          <button type="button" onClick={onCancel} aria-label="Fechar" className="tap-icon">
            <CloseIcon />
          </button>
        </header>

        <div className="space-y-2 border-b border-stone-800 p-3">
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-stone-500" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nome, SKU ou espécie…"
              className="input pl-10"
            />
          </div>
          <PickerControls {...prefs.controls} />
        </div>

        {error && <p className="px-4 pt-3 text-sm text-red-400">{error}</p>}
        <ProductPickerList
          items={visible}
          view={prefs.view}
          resetKey={`${query}|${prefs.controls.field}|${prefs.controls.dir}`}
          selected={selected}
          onToggle={toggle}
          className="min-h-0 flex-1 overflow-y-auto p-2"
          header={
            <SelectAllRow all={allSelected} some={someSelected} onToggle={toggleAll}>
              Selecionar todos ({visible.length})
            </SelectAllRow>
          }
          empty={error ? null : <p className="p-2 text-sm text-stone-400">Nenhum produto encontrado.</p>}
        />

        <footer className="flex justify-end gap-2 border-t border-stone-800 p-3">
          <button type="button" onClick={onCancel} className="btn-secondary">
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onConfirm([...selected])}
            disabled={selected.size === 0}
            className="btn-primary"
          >
            Vincular{selected.size > 0 ? ` (${selected.size})` : ''}
          </button>
        </footer>
      </div>
    </div>
  )
}
