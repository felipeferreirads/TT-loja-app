import { ChevronDownIcon, ChevronUpIcon } from './icons'

/** Move o item de `from` uma posição para cima (-1) ou para baixo (+1), sem alterar a lista original. */
export function moveItem<T>(list: T[], from: number, delta: -1 | 1): T[] {
  const to = from + delta
  if (to < 0 || to >= list.length) return list
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

/**
 * Par de setas para reordenar uma linha de lista editável (mesmo padrão do
 * editor de procedência). Não renderiza nada quando a lista tem uma só linha.
 */
export function ReorderButtons({
  index,
  count,
  onMove,
  upLabel,
  downLabel,
}: {
  index: number
  count: number
  onMove: (delta: -1 | 1) => void
  upLabel: string
  downLabel: string
}) {
  if (count < 2) return null
  const cls = 'p-1.5 text-stone-400 hover:text-stone-100 disabled:opacity-30 disabled:hover:text-stone-400'
  return (
    <span className="flex shrink-0 items-center">
      <button type="button" disabled={index === 0} onClick={() => onMove(-1)} title={upLabel} aria-label={upLabel} className={cls}>
        <ChevronUpIcon />
      </button>
      <button type="button" disabled={index === count - 1} onClick={() => onMove(1)} title={downLabel} aria-label={downLabel} className={cls}>
        <ChevronDownIcon />
      </button>
    </span>
  )
}
