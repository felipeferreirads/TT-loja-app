import { Link } from 'react-router-dom'

/** Barra horizontal simples (label + valor + preenchimento proporcional) —
 *  compartilhada pelas abas Visão Geral e Por Tipo. Extraída de
 *  StatsOverviewTab.tsx quando a Por Tipo passou a precisar dela também. */
export function Bar({
  label,
  value,
  max,
  href,
  onClick,
  title,
  labelWidth = 'w-40',
  gap = 'gap-3',
}: {
  label: React.ReactNode
  value: number
  max: number
  href?: string
  onClick?: () => void
  title?: string
  /** Classe Tailwind de largura da coluna do rótulo — w-40 por padrão (rótulos
   *  longos, ex.: nome de propriedade). Rótulos curtos e uniformes (ex.: ano)
   *  podem passar algo estreito tipo w-12 pra barra quase encostar no rótulo. */
  labelWidth?: string
  /** Classe Tailwind de espaçamento entre rótulo e barra — gap-3 por padrão. */
  gap?: string
}) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0
  return (
    <div className={`flex items-center ${gap}`}>
      <div className={`${labelWidth} shrink-0 truncate text-sm text-stone-300`}>
        {href ? (
          <Link to={href} className="hover:text-amber-400" title={title}>
            {label}
          </Link>
        ) : onClick ? (
          <button onClick={onClick} className="truncate text-left hover:text-amber-400" title={title}>
            {label}
          </button>
        ) : (
          label
        )}
      </div>
      <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-stone-800">
        <div className="h-full rounded-full bg-amber-500/80" style={{ width: `${Math.max(pct, 2)}%` }} />
      </div>
      <div className="w-12 shrink-0 text-right text-sm tabular-nums text-stone-400">{value}</div>
    </div>
  )
}

/** Chip compacto pra opção de exibição de um card (agrupar/mostrar/ordenar…) —
 *  rótulo curto no chip + legenda completa no `title` nativo. Modelo padrão
 *  pra todo toggle de card das Estatísticas (substituiu o `ToggleSwitch` com
 *  label longa, que lotava o cabeçalho em cards com 2+ opções). */
export function OptionChip({
  active,
  onClick,
  label,
  title,
}: {
  active: boolean
  onClick: () => void
  label: string
  title: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={active}
      className={`rounded-full px-3 py-1 text-xs whitespace-nowrap transition ${
        active ? 'bg-amber-600 text-white' : 'bg-stone-800 text-stone-400 hover:text-stone-200'
      }`}
    >
      {label}
    </button>
  )
}
