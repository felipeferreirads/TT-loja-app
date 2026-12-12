import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CheckboxMark } from '../../components/Checkbox'
import { PackageIcon } from '../../components/icons'
import { PICKER_VIEWS, type PickerView } from '../../components/PickerControls'
import { usePersistedSort } from '../../lib/usePersistedSort'
import { usePersistedView } from '../../lib/usePersistedView'
import { ITEM_KIND_LABELS, type StoreProduct } from '../../types/db'
import { useCoverUrls } from './queries'
import { speciesOf } from './list/columns'
import {
  PRODUCT_SORT_OPTIONS,
  compareBy,
  defaultSortDir,
  type ProductSortField,
} from './list/productFilters'

// Lista/grade de produtos para escolher (vincular a documento ou lote, copiar de
// outro produto). Mesmo desenho do seletor de itens do catálogo pessoal.

const GRID_CLASS: Record<Exclude<PickerView, 'list'>, string> = {
  'grid-sm': 'grid grid-cols-4 gap-1.5 sm:grid-cols-6',
  'grid-md': 'grid grid-cols-3 gap-2 sm:grid-cols-4',
  'grid-lg': 'grid grid-cols-2 gap-3 sm:grid-cols-3',
}

/** Produtos montados por vez: a lista inteira, com foto por linha, travaria a tela. */
const RENDER_STEP = 60

export const sortProducts = (list: StoreProduct[], field: ProductSortField, dir: 'asc' | 'desc') =>
  [...list].sort((a, b) => {
    const diff = compareBy(field, a, b)
    return dir === 'asc' ? diff : -diff
  })

export const PRODUCT_SORT_FIELDS = PRODUCT_SORT_OPTIONS.map((o) => o.value)

/** Ordem inicial do seletor: a da lista de Produtos, quando houver. */
function productsListSort(): { field: ProductSortField; dir: 'asc' | 'desc' } {
  try {
    const parsed = JSON.parse(window.localStorage.getItem('tt_loja_products_sort') ?? 'null')
    if (parsed && PRODUCT_SORT_FIELDS.includes(parsed.field) && (parsed.dir === 'asc' || parsed.dir === 'desc')) {
      return { field: parsed.field, dir: parsed.dir }
    }
  } catch {
    // Sem leitura: usa o padrão.
  }
  return { field: 'name', dir: 'asc' }
}

/** Preferências do seletor (visualização e ordem), separadas das da lista de Produtos. */
export function useProductPickerPrefs() {
  const [view, setView] = usePersistedView<PickerView>('tt_loja_picker_view', PICKER_VIEWS, 'list')
  const [initialSort] = useState(productsListSort)
  const sort = usePersistedSort<ProductSortField>('tt_loja_picker_sort', PRODUCT_SORT_FIELDS, initialSort, defaultSortDir)
  const { field, dir } = sort
  const sortItems = useMemo(() => (list: StoreProduct[]) => sortProducts(list, field, dir), [field, dir])
  return {
    view,
    setView,
    sortItems,
    /** Props de `PickerControls`. */
    controls: {
      options: PRODUCT_SORT_OPTIONS,
      field,
      dir,
      onChangeField: (next: string) => sort.changeField(next as ProductSortField),
      onToggleDir: sort.toggleDir,
      view,
      onChangeView: setView,
    },
  }
}

function ProductThumb({ url, large = false }: { url: string | undefined; large?: boolean }) {
  const size = large ? 'aspect-square w-full' : 'h-8 w-8 shrink-0 rounded'
  return url ? (
    <img src={url} alt="" loading="lazy" draggable={false} className={`${size} object-cover`} />
  ) : (
    <span className={`flex ${size} items-center justify-center bg-stone-800 opacity-50 ${large ? 'text-2xl' : 'text-xs'}`}>
      <PackageIcon />
    </span>
  )
}

const productDetail = (p: StoreProduct) => [ITEM_KIND_LABELS[p.kind], speciesOf(p), p.sku].filter(Boolean).join(' · ')

/** Com `onToggle`, seleção múltipla; com `onPick`, o clique escolhe um produto. */
export function ProductPickerList({
  items,
  view,
  resetKey,
  selected,
  onToggle,
  onPick,
  header,
  empty,
  className = 'min-h-0 flex-1 overflow-y-auto',
}: {
  items: StoreProduct[]
  view: PickerView
  /** Quando muda (busca, ordem), volta ao topo e ao primeiro bloco. */
  resetKey?: unknown
  selected?: ReadonlySet<string>
  onToggle?: (product: StoreProduct) => void
  onPick?: (product: StoreProduct) => void
  header?: ReactNode
  empty?: ReactNode
  className?: string
}) {
  const covers = useCoverUrls().data ?? {}
  const scrollRef = useRef<HTMLDivElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const [limit, setLimit] = useState(RENDER_STEP)
  const hasMore = limit < items.length

  useEffect(() => {
    setLimit(RENDER_STEP)
    scrollRef.current?.scrollTo({ top: 0 })
  }, [resetKey, view])

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!hasMore || !sentinel) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setLimit((n) => n + RENDER_STEP)
      },
      { root: scrollRef.current, rootMargin: '300px' },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [hasMore, limit])

  const choose = onToggle ?? onPick

  return (
    <div ref={scrollRef} className={className}>
      {items.length === 0 && empty}
      {items.length > 0 && header}
      <div className={view === 'list' ? 'space-y-0.5' : GRID_CLASS[view]}>
        {items.slice(0, limit).map((p) => {
          const checked = !!selected?.has(p.id)
          const common = {
            type: 'button' as const,
            role: onToggle ? 'checkbox' : undefined,
            'aria-checked': onToggle ? checked : undefined,
            onClick: () => choose?.(p),
          }
          return view === 'list' ? (
            <button
              key={p.id}
              {...common}
              className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-stone-800"
            >
              {onToggle && <CheckboxMark checked={checked} />}
              <ProductThumb url={covers[p.id]} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-stone-100">{p.name}</span>
                <span className="block truncate text-xs text-stone-500">{productDetail(p)}</span>
              </span>
            </button>
          ) : (
            <button
              key={p.id}
              {...common}
              title={[p.name, productDetail(p)].filter(Boolean).join(' · ')}
              className={`relative flex min-w-0 flex-col self-start overflow-hidden rounded-lg border text-left transition ${
                checked ? 'border-amber-500 bg-amber-950/30' : 'border-stone-800 bg-stone-950/40 hover:border-stone-600'
              }`}
            >
              <ProductThumb url={covers[p.id]} large />
              {onToggle && <CheckboxMark checked={checked} className="absolute top-1 left-1" />}
              <span className="block w-full min-w-0 px-1.5 py-1">
                {p.sku && <span className="block truncate font-mono text-[11px] text-amber-500">{p.sku}</span>}
                <span className="block truncate text-xs text-stone-200">{p.name}</span>
              </span>
            </button>
          )
        })}
      </div>
      {hasMore && <div ref={sentinelRef} className="h-6" />}
    </div>
  )
}
