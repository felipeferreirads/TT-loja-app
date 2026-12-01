import { Link } from 'react-router-dom'
import { ITEM_KIND_LABELS, type StoreProduct } from '../../types/db'
import { formatMoney } from '../../lib/format'
import { BROWSE_NAV_STATE } from '../../lib/browseSequence'
import { useLongPress } from '../../lib/useLongPress'
import { CheckIcon, PhotoIcon, StackIcon, WarningIcon } from '../../components/icons'
import type { CardMode, CardPhotoFormat } from '../settings/prefs'

export interface CardDisplay {
  mode: CardMode
  photoFormat: CardPhotoFormat
  /** Só no modo "foto": exibe o nome sobre a imagem ao passar o mouse (sempre visível no toque). */
  hoverName: boolean
}

const DEFAULT_DISPLAY: CardDisplay = { mode: 'full', photoFormat: 'square', hoverName: false }

/** Tile da visualização em grade — capa, nome, tipo, preço e estoque, conforme o modo escolhido em Configurações. */
export function ProductCard({
  product,
  coverUrl,
  display = DEFAULT_DISPLAY,
  selection,
  onLongPress,
}: {
  product: StoreProduct
  coverUrl?: string
  /** Preferências de Configurações → Exibição; a página lê uma vez e repassa a todos os cartões. */
  display?: CardDisplay
  /** Modo seleção: o toque marca/desmarca em vez de abrir a ficha. */
  selection?: { selected: boolean; onToggle: () => void }
  /** Toque longo fora do modo seleção liga a seleção já marcando este item. */
  onLongPress?: () => void
}) {
  const longPress = useLongPress(!selection && onLongPress ? onLongPress : null)
  const outOfStock = product.stock_quantity <= 0
  // Opt-in (`min_stock`) — só acende pra quem o dono escolheu monitorar, não
  // pra toda peça única sem estoque de reposição.
  const lowStock = !outOfStock && product.min_stock != null && product.stock_quantity <= product.min_stock
  return (
    <Link
      to={`/produtos/${product.id}`}
      state={BROWSE_NAV_STATE}
      {...longPress.handlers}
      onClick={(e) => {
        if (selection) {
          e.preventDefault()
          selection.onToggle()
        } else if (longPress.consumeClick()) e.preventDefault()
      }}
      draggable={false}
      className={`group flex flex-col overflow-hidden rounded-lg border transition select-none ${
        selection?.selected ? 'border-amber-500 ring-1 ring-amber-500' : 'border-stone-800 hover:border-stone-600'
      }`}
    >
      {/* `@container`: o selo de lote mede a fonte pela largura do PRÓPRIO cartão (`cqw`),
          com piso e teto, para ficar proporcional à foto em qualquer densidade de grade. */}
      <div
        className={`@container relative flex w-full items-center justify-center bg-stone-900 ${
          display.photoFormat === 'portrait' ? 'aspect-[3/4]' : 'aspect-square'
        }`}
      >
        {coverUrl ? (
          <img src={coverUrl} alt={product.name} loading="lazy" draggable={false} className="h-full w-full object-cover" />
        ) : (
          <PhotoIcon className="h-8 w-8 text-stone-700" />
        )}
        {product.lot_suffix && (
          <span className="absolute top-[clamp(3px,3cqw,6px)] left-[clamp(3px,3cqw,6px)] max-w-[60cqw] truncate rounded bg-black/60 px-[0.45em] py-[0.3em] font-mono text-[clamp(8px,6.5cqw,11px)] leading-none text-amber-400">
            #{product.lot_suffix}
          </span>
        )}
        {selection && (
          <span
            className={`absolute top-1.5 right-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full border text-sm ${
              selection.selected ? 'border-amber-500 bg-amber-600 text-white' : 'border-stone-400 bg-black/50 text-transparent'
            }`}
            aria-hidden
          >
            <CheckIcon />
          </span>
        )}
        {product.is_lot && !selection && (
          <span className="absolute top-1 right-1 rounded bg-black/60 p-1" title="Lote">
            <StackIcon className="h-3 w-3 text-stone-300" />
          </span>
        )}
        {display.mode === 'photo' && display.hoverName && (
          <span className="absolute inset-x-0 bottom-0 truncate bg-black/65 px-2 py-1 text-xs text-white mouse:opacity-0 mouse:group-hover:opacity-100">
            {product.name}
          </span>
        )}
      </div>
      {display.mode !== 'photo' && (
        <div className="flex flex-1 flex-col gap-1 p-2">
          <span className="truncate text-sm text-stone-100">{product.name}</span>
          {display.mode === 'full' && (
            <>
              <span className="truncate text-xs text-stone-500">
                {ITEM_KIND_LABELS[product.kind]}
                {product.minerals?.[0]?.name ? ` · ${product.minerals[0].name}` : ''}
              </span>
              <span className="mt-auto flex items-center justify-between pt-1 text-xs">
                <span className="text-stone-200">{formatMoney(product.sale_price)}</span>
                <span
                  className={`inline-flex items-center gap-1 ${outOfStock ? 'text-red-400' : lowStock ? 'text-amber-500' : 'text-stone-500'}`}
                >
                  {lowStock && <WarningIcon className="h-3 w-3" />}
                  {product.stock_quantity} un.
                </span>
              </span>
            </>
          )}
        </div>
      )}
    </Link>
  )
}
