import { useEffect, useMemo, useState } from 'react'
import type { StoreSupplier } from '../../types/db'
import { fetchSuppliers, createSupplier, updateSupplier, deleteSupplier, type StoreSupplierInput } from './api'
import { SupplierFormDialog } from './SupplierFormDialog'
import { contactSummary } from './contactEntries'
import { useConfirm } from '../../components/DialogProvider'
import { useToast } from '../../components/ToastProvider'
import { EmptyState } from '../../components/EmptyState'
import { PlusIcon, TruckIcon } from '../../components/icons'
import { Flag } from '../../components/Flag'
import { countryName } from '../../lib/format'
import { usePersistedSort } from '../../lib/usePersistedSort'
import { usePersistedView } from '../../lib/usePersistedView'
import { CARD_CLASS, CARD_GRID_CLASS, PICKER_VIEWS, PickerControls } from '../../components/PickerControls'

type SortKey = 'name' | 'country'
const SORT_KEYS: readonly SortKey[] = ['name', 'country']
const SORT_OPTIONS = [
  { value: 'name', label: 'Nome', ascLabel: 'A a Z', descLabel: 'Z a A' },
  { value: 'country', label: 'País', ascLabel: 'A a Z', descLabel: 'Z a A' },
]
const defaultDir = () => 'asc' as const

const compareText = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base', numeric: true })

export function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<StoreSupplier[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<StoreSupplier | null | 'new'>(null)
  const confirm = useConfirm()
  const toast = useToast()
  const [view, setView] = usePersistedView('tt_loja_suppliers_view', PICKER_VIEWS, 'list')
  const sort = usePersistedSort<SortKey>('tt_loja_suppliers_sort', SORT_KEYS, { field: 'name', dir: 'asc' }, defaultDir)

  const sorted = useMemo(() => {
    const dir = sort.dir === 'asc' ? 1 : -1
    return [...suppliers].sort((a, b) => {
      if (sort.field === 'name') return dir * compareText(a.name, b.name)
      // Sem país informado vai sempre para o fim; no mesmo país, ordem de nome.
      const countryA = countryName(a.address_country) ?? ''
      const countryB = countryName(b.address_country) ?? ''
      if (!countryA !== !countryB) return countryA ? -1 : 1
      return dir * compareText(countryA, countryB) || compareText(a.name, b.name)
    })
  }, [suppliers, sort.field, sort.dir])

  const load = () => {
    setLoading(true)
    fetchSuppliers()
      .then(setSuppliers)
      .catch((err) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  const handleSave = async (input: StoreSupplierInput) => {
    if (editing && editing !== 'new') await updateSupplier(editing.id, input)
    else await createSupplier(input)
    setEditing(null)
    toast.success('Fornecedor salvo.')
    load()
  }

  const handleDelete = async (supplier: StoreSupplier) => {
    const msg = supplier.in_collection
      ? `Tirar "${supplier.name}" da loja? O cadastro continua na Coleção.`
      : `Apagar "${supplier.name}"? Essa ação não pode ser desfeita.`
    if (!(await confirm(msg, { danger: true }))) return
    await deleteSupplier(supplier)
    toast.success(supplier.in_collection ? 'Fornecedor removido da loja.' : 'Fornecedor apagado.')
    load()
  }

  return (
    <div>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-2 sm:mb-6">
        <h1 className="text-xl font-bold text-stone-100">Fornecedores</h1>
        <button type="button" onClick={() => setEditing('new')} className="btn-primary h-9 min-h-9 w-9 shrink-0 px-0 py-0" title="Novo fornecedor" aria-label="Novo fornecedor">
          <PlusIcon />
        </button>
      </header>

      {loading && <p className="text-sm text-stone-400">Carregando…</p>}
      {error && <p className="text-sm text-red-400">{error}</p>}

      {!loading && !error && suppliers.length === 0 && (
        <EmptyState icon={TruckIcon} title="Nenhum fornecedor cadastrado ainda" />
      )}

      {suppliers.length > 0 && (
        <div className="mb-3">
          <PickerControls
            options={SORT_OPTIONS}
            field={sort.field}
            dir={sort.dir}
            onChangeField={(field) => sort.changeField(field as SortKey)}
            onToggleDir={sort.toggleDir}
            view={view}
            onChangeView={setView}
          />
        </div>
      )}

      {suppliers.length > 0 && view !== 'list' && (
        <div className={CARD_GRID_CLASS[view]}>
          {sorted.map((s) => (
            <div key={s.id} className={CARD_CLASS}>
              <span className="line-clamp-2 break-words text-stone-100">{s.name}</span>
              {s.address_country && (
                <span className="flex min-w-0 items-center gap-1.5 text-xs text-stone-400">
                  <Flag code={s.address_country} />
                  <span className="truncate">{countryName(s.address_country)}</span>
                </span>
              )}
              <span className="text-xs break-words text-stone-500">{contactSummary(s)}</span>
              <span className="mt-auto flex gap-3 pt-1 text-xs">
                <button type="button" onClick={() => setEditing(s)} className="text-amber-500 hover:underline">
                  Editar
                </button>
                <button type="button" onClick={() => void handleDelete(s)} className="text-red-400 hover:underline">
                  Apagar
                </button>
              </span>
            </div>
          ))}
        </div>
      )}

      {suppliers.length > 0 && view === 'list' && (
        <div className="overflow-x-auto rounded-lg border border-stone-800">
          <table className="w-full text-left text-sm">
            <thead className="bg-stone-900 text-stone-400">
              <tr>
                <th className="px-3 py-2 font-medium">Nome</th>
                <th className="hidden px-3 py-2 font-medium sm:table-cell">Contato</th>
                <th className="hidden px-3 py-2 font-medium md:table-cell">CNPJ / Doc.</th>
                <th className="hidden px-3 py-2 font-medium md:table-cell">Notas</th>
                <th className="px-3 py-2 font-medium"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800">
              {sorted.map((s) => (
                <tr key={s.id}>
                  <td className="px-3 py-2 text-stone-100">
                    {s.name}
                    <span className="block text-xs break-words text-stone-500 sm:hidden">
                      {contactSummary(s)}
                    </span>
                  </td>
                  <td className="hidden px-3 py-2 text-stone-400 sm:table-cell">{contactSummary(s) || '—'}</td>
                  <td className="hidden px-3 py-2 font-mono text-xs text-stone-400 md:table-cell">{s.tax_id ?? '—'}</td>
                  <td className="hidden max-w-xs truncate px-3 py-2 text-stone-400 md:table-cell">{s.notes ?? '—'}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    <button type="button" onClick={() => setEditing(s)} className="text-amber-500 hover:underline">
                      Editar
                    </button>{' '}
                    <button type="button" onClick={() => void handleDelete(s)} className="text-red-400 hover:underline">
                      Apagar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <SupplierFormDialog
          supplier={editing === 'new' ? null : editing}
          onSave={handleSave}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
