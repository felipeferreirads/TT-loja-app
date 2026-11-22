import { useEffect, useRef, useState } from 'react'
import { RefreshIcon } from './icons'
import { hapticTick } from '../lib/haptics'

/** Distância (px, já amortecida) a partir da qual soltar atualiza. */
const THRESHOLD = 64
/** Teto do deslocamento do indicador (px). */
const MAX_PULL = 96
/** Quanto do movimento do dedo vira deslocamento (0..1): dá a sensação de resistência. */
const DAMPING = 0.5

export type PullBlocker = 'offline' | 'blocked'

export interface PullToRefreshLabels {
  pull: string
  release: string
  refreshing: string
  blocked: string
  offline: string
}

interface Props {
  /** Interface de toque ativa e tela elegível. Falso = nenhum listener é registrado. */
  enabled: boolean
  /** Revalida os dados da tela. O indicador gira até a Promise terminar. */
  onRefresh: () => Promise<unknown> | void
  /** Motivo para NÃO atualizar agora (sem rede, edição pendente de envio) ou `null`. */
  getBlocker: () => PullBlocker | null
  labels: PullToRefreshLabels
  /** Id da área rolável. O padrão é a do Layout dos dois apps. */
  scrollContainerId?: string
}

/**
 * Puxar para atualizar (só interface de toque): com a tela rolada até o topo,
 * arrastar para baixo e soltar chama `onRefresh`. Sem domínio e sem idioma, para
 * ser idêntico no catálogo e na loja: cada app decide em quais rotas ele vale
 * (`enabled`), o que revalidar (`onRefresh`), quando bloquear (`getBlocker`) e
 * passa os textos.
 *
 * Não dispara quando:
 * - o toque começa em campo de texto, controle deslizante ou sobreposição fixa
 *   (`.fixed`) ou em elemento marcado com `data-no-pull`;
 * - algum contêiner rolável sob o dedo (ex.: a planilha) não está no topo;
 * - o gesto é para cima ou mais horizontal que vertical.
 */
export function PullToRefreshGesture({ enabled, onRefresh, getBlocker, labels, scrollContainerId = 'app-scroll-container' }: Props) {
  const [pull, setPull] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [notice, setNotice] = useState<PullBlocker | null>(null)
  // Topo da área rolável (px da viewport) = base do cabeçalho, cuja altura
  // varia (logo, área segura do aparelho). O indicador fica POR CIMA do
  // cabeçalho, centralizado nele: desce de fora da tela conforme se puxa e
  // para no meio do cabeçalho enquanto atualiza, sem cobrir a lista.
  const [anchorTop, setAnchorTop] = useState(56)

  // Valores lidos pelo listener nativo (registrado uma vez por rota).
  const stateRef = useRef({ onRefresh, getBlocker, refreshing })
  stateRef.current = { onRefresh, getBlocker, refreshing }

  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => setNotice(null), 2500)
    return () => clearTimeout(id)
  }, [notice])

  useEffect(() => {
    const main = document.getElementById(scrollContainerId)
    if (!enabled || !main) return

    let start: { x: number; y: number } | null = null
    let pulling = false
    let current = 0
    let armed = false

    const refresh = async () => {
      const blocker = stateRef.current.getBlocker()
      if (blocker) return setNotice(blocker)
      setRefreshing(true)
      try {
        await stateRef.current.onRefresh()
      } finally {
        setRefreshing(false)
      }
    }

    const blockedTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof Element)) return true
      if (target.closest('input, textarea, select, canvas, [contenteditable], [role="slider"], [data-no-pull], .fixed')) return true
      // Qualquer contêiner rolável entre o dedo e o <main> precisa estar no topo.
      for (let el: Element | null = target; el && el !== main; el = el.parentElement) {
        if (el instanceof HTMLElement && el.scrollTop > 0) return true
      }
      return false
    }

    const onStart = (e: TouchEvent) => {
      start = null
      pulling = false
      if (e.touches.length !== 1 || stateRef.current.refreshing || main.scrollTop > 0 || blockedTarget(e.target)) return
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY }
      const top = Math.round(main.getBoundingClientRect().top)
      setAnchorTop((prev) => (prev === top ? prev : top))
    }
    const onMove = (e: TouchEvent) => {
      if (!start) return
      const dx = e.touches[0].clientX - start.x
      const dy = e.touches[0].clientY - start.y
      if (!pulling) {
        // Para cima, ou mais horizontal que vertical: é rolagem/deslize, não puxar.
        if (dy < 0 || Math.abs(dx) > Math.abs(dy)) {
          start = null
          return
        }
        if (dy < 8) return
        pulling = true
      }
      if (main.scrollTop > 0) {
        start = null
        pulling = false
        current = 0
        setPull(0)
        return
      }
      e.preventDefault()
      current = Math.min(MAX_PULL, dy * DAMPING)
      const nowArmed = current >= THRESHOLD
      if (nowArmed && !armed) hapticTick()
      armed = nowArmed
      setPull(current)
    }
    const onEnd = () => {
      const shouldRefresh = pulling && current >= THRESHOLD
      start = null
      pulling = false
      armed = false
      current = 0
      setPull(0)
      if (shouldRefresh) void refresh()
    }

    main.addEventListener('touchstart', onStart, { passive: true })
    main.addEventListener('touchmove', onMove, { passive: false })
    main.addEventListener('touchend', onEnd)
    main.addEventListener('touchcancel', onEnd)
    // Sem isso o Chrome do Android recarrega a página inteira ao puxar no topo.
    const prev = main.style.overscrollBehaviorY
    main.style.overscrollBehaviorY = 'contain'
    return () => {
      main.removeEventListener('touchstart', onStart)
      main.removeEventListener('touchmove', onMove)
      main.removeEventListener('touchend', onEnd)
      main.removeEventListener('touchcancel', onEnd)
      main.style.overscrollBehaviorY = prev
    }
  }, [enabled, scrollContainerId])

  if (!enabled || (pull === 0 && !refreshing && !notice)) return null
  // 0 = fora da tela (acima), 1 = centralizado no cabeçalho.
  const progress = refreshing || notice ? 1 : Math.min(1, pull / THRESHOLD)
  const armed = pull >= THRESHOLD
  const label = refreshing ? labels.refreshing : notice ? labels[notice] : armed ? labels.release : labels.pull
  return (
    <div
      className="pointer-events-none fixed left-1/2 z-50"
      style={{
        top: anchorTop / 2,
        transform: `translate(-50%, calc(-50% + ${(progress - 1) * anchorTop}px))`,
        transition: pull === 0 ? 'transform 200ms ease-out' : undefined,
      }}
      role="status"
      aria-live="polite"
    >
      <span className="inline-flex items-center gap-2 rounded-full bg-stone-900/95 px-3 py-2 text-xs font-medium text-stone-100 shadow-lg ring-1 ring-white/10">
        <RefreshIcon
          className={refreshing ? 'animate-spin text-amber-400' : armed ? 'text-amber-400' : 'text-stone-400'}
          style={refreshing ? undefined : { transform: `rotate(${(pull / THRESHOLD) * 270}deg)` }}
        />
        {label}
      </span>
    </div>
  )
}
