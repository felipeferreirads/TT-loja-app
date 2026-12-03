/**
 * Card padrão das abas de Estatísticas (Visão Geral e Financeira usam este;
 * Armazenamento e Geográfica têm layout próprio).
 *
 * Duas responsabilidades além do enquadramento visual:
 *
 * 1. **Cabeçalho fora da área rolável.** O corpo é que rola, então título e
 *    toggles continuam visíveis com a lista aberta — sem precisar de
 *    `position: sticky`. O botão "Ver todos" fica abaixo do conteúdo (fora do
 *    scroll), não no cabeçalho.
 * 2. **Expandido não estoura a página.** Com `expanded`, o corpo ganha teto
 *    de altura e rolagem interna (`overscroll-contain` pra roda do mouse não
 *    vazar pra página). Sem isso, "Ver todos" num card de 60 países empurra
 *    o rodapé pra centenas de pixels abaixo.
 * 3. **`extraBelow`.** Por padrão `headerExtra` fica ao lado do título, na
 *    mesma linha. Com `extraBelow`, vira uma linha própria abaixo do título
 *    — usado no card "Amostras por mineral", que tem 2 toggles e apertava o
 *    título em telas médias.
 */
export function StatsCard({
  title,
  headerExtra,
  extraBelow,
  expanded,
  onToggleExpanded,
  totalRows,
  viewAllLabel,
  viewLessLabel,
  children,
}: {
  title: string
  headerExtra?: React.ReactNode
  extraBelow?: boolean
  /** Presente = o card tem lista longa; controla o botão e a rolagem interna. */
  expanded?: boolean
  onToggleExpanded?: () => void
  /** Total de linhas disponíveis, mostrado no botão ("Ver todos (58)"). */
  totalRows?: number
  viewAllLabel: string
  viewLessLabel: string
  children: React.ReactNode
}) {
  const expandable = onToggleExpanded !== undefined
  const titleEl = <h2 className="text-sm font-semibold tracking-wide text-stone-300 uppercase">{title}</h2>
  const extraEl = headerExtra ? <div className="flex flex-wrap items-center gap-x-4 gap-y-2">{headerExtra}</div> : null

  return (
    <section className="flex flex-col overflow-hidden rounded-xl border border-stone-800 bg-stone-900">
      <div className="p-4 pb-3">
        {extraBelow ? (
          <div className="space-y-2">
            {titleEl}
            {extraEl}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            {titleEl}
            {extraEl}
          </div>
        )}
      </div>
      <div className={`px-4 ${expanded ? 'max-h-[70vh] overflow-y-auto overscroll-contain' : ''} ${expandable ? '' : 'pb-4'}`}>
        {children}
      </div>
      {expandable && (
        <div className="p-4 pt-3">
          <button
            type="button"
            onClick={onToggleExpanded}
            aria-expanded={expanded}
            className="text-sm text-amber-500 hover:text-amber-400"
          >
            {expanded ? viewLessLabel : `${viewAllLabel}${totalRows ? ` (${totalRows})` : ''}`}
          </button>
        </div>
      )}
    </section>
  )
}
