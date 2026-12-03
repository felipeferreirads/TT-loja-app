import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { countryName } from '../lib/format'
import { Flag } from './Flag'
import { useWorldTopo, buildWorldGeographies } from '../lib/worldTopo'
import { buildColorScale } from '../lib/mapColor'

// Mapa-múndi coroplético (cor por concentração). O TopoJSON vem por CDN em
// runtime (mesma abordagem das bandeiras via flagcdn). SVG feito à mão com
// d3-geo para ter controle total de cor/tooltip/clique.

const MAP_W = 800
const MAP_H = 380
const ZOOM_MIN = 1
const ZOOM_MAX = 8
const ZOOM_STEP = 1.5

export interface WorldMapLabels {
  loading: string
  zoomIn: string
  zoomOut: string
  ariaLabel: string
  itemSingular: string
  itemPlural: string
  countriesLegend: string
}

interface Props {
  labels: WorldMapLabels
  counts: Map<string, number>
  total: number
  onCountryClick: (code: string) => void
}

export function WorldMap({ counts, total, onCountryClick, labels }: Props) {
  const [hover, setHover] = useState<{ code: string | null; label?: string; flagCode?: string; x: number; y: number } | null>(null)
  const [zoom, setZoom] = useState(1)
  // Deslocamento do centro do viewBox (em unidades do mapa), pra arrastar
  // quando estiver com zoom. Em zoom 1 não há pra onde arrastar.
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const svgRef = useRef<SVGSVGElement>(null)
  const dragRef = useRef<{ startClientX: number; startClientY: number; startPan: { x: number; y: number }; dragged: boolean } | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  // Evita que soltar o arrasto em cima de um país dispare o clique dele.
  const suppressClickRef = useRef(false)
  // Pointer Events já unificam mouse/touch/caneta — um dedo só usa o mesmo
  // caminho de arrasto do mouse. Pinça (2 dedos) precisa rastrear os dois
  // pointers simultâneos pra medir a distância entre eles.
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const pinchRef = useRef<{ startDist: number; startZoom: number } | null>(null)

  const viewW = MAP_W / zoom
  const viewH = MAP_H / zoom

  const clampPan = (p: { x: number; y: number }) => ({
    x: Math.max(-(MAP_W - viewW) / 2, Math.min((MAP_W - viewW) / 2, p.x)),
    y: Math.max(-(MAP_H - viewH) / 2, Math.min((MAP_H - viewH) / 2, p.y)),
  })

  // Zoom centralizado: recorta o viewBox mantendo o centro (+ pan) fixo.
  const viewBox = `${(MAP_W - viewW) / 2 + pan.x} ${(MAP_H - viewH) / 2 + pan.y} ${viewW} ${viewH}`

  const zoomIn = () => setZoom((z) => Math.min(z * ZOOM_STEP, ZOOM_MAX))
  const zoomOut = () => setZoom((z) => Math.max(z / ZOOM_STEP, ZOOM_MIN))

  // Se o zoom mudar (inclusive voltando a 1), o pan precisa ser recortado
  // para o novo viewBox — senão fica "preso" fora dos limites do mapa.
  useEffect(() => {
    setPan((p) => clampPan(p))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom])

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    // Cada interação nova começa "limpa" — evita que um arrasto solto fora
    // de qualquer país (sem clique pra consumir a flag) trave o próximo clique.
    suppressClickRef.current = false
    ;(e.target as Element).setPointerCapture(e.pointerId)
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (pointersRef.current.size === 2) {
      // Segundo dedo pousou: começa a pinça, cancela arrasto de 1 dedo em curso.
      dragRef.current = null
      setIsDragging(false)
      const [a, b] = [...pointersRef.current.values()]
      pinchRef.current = { startDist: Math.hypot(a.x - b.x, a.y - b.y), startZoom: zoom }
    } else if (pointersRef.current.size === 1 && zoom > ZOOM_MIN) {
      dragRef.current = { startClientX: e.clientX, startClientY: e.clientY, startPan: pan, dragged: false }
      setIsDragging(true)
    }
  }
  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (pointersRef.current.size === 2 && pinchRef.current) {
      const [a, b] = [...pointersRef.current.values()]
      const dist = Math.hypot(a.x - b.x, a.y - b.y)
      if (dist > 0) {
        const nextZoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, pinchRef.current.startZoom * (dist / pinchRef.current.startDist)))
        setZoom(nextZoom)
      }
      return
    }

    const drag = dragRef.current
    if (!drag || !svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    const scale = viewW / rect.width
    const dxPx = e.clientX - drag.startClientX
    const dyPx = e.clientY - drag.startClientY
    if (Math.abs(dxPx) > 3 || Math.abs(dyPx) > 3) drag.dragged = true
    setPan(clampPan({ x: drag.startPan.x - dxPx * scale, y: drag.startPan.y - dyPx * scale }))
  }
  const endDrag = (e: ReactPointerEvent<SVGSVGElement>) => {
    pointersRef.current.delete(e.pointerId)

    if (pointersRef.current.size < 2) pinchRef.current = null

    if (pointersRef.current.size === 0) {
      if (dragRef.current?.dragged) suppressClickRef.current = true
      dragRef.current = null
      setIsDragging(false)
    } else if (pointersRef.current.size === 1) {
      // Saiu da pinça com 1 dedo ainda na tela: reinicia o arrasto a partir
      // da posição atual dele, senão o mapa "pula" pro delta acumulado da pinça.
      const [pos] = [...pointersRef.current.values()]
      if (zoom > ZOOM_MIN) {
        dragRef.current = { startClientX: pos.x, startClientY: pos.y, startPan: pan, dragged: false }
        setIsDragging(true)
      }
    }
  }
  const handleCountryClick = (code: string) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    onCountryClick(code)
  }

  const { data: topo, isLoading, error } = useWorldTopo()

  const geographies = useMemo(() => (topo ? buildWorldGeographies(topo, MAP_W, MAP_H) : null), [topo])
  const scale = useMemo(() => buildColorScale(counts.values()), [counts])

  const hoverCount = hover?.code ? counts.get(hover.code) ?? 0 : 0
  const hoverPct = hover?.code && total > 0 ? (hoverCount / total) * 100 : 0

  return (
    <section className="relative rounded-xl border border-stone-800 bg-stone-900 p-3">
      {isLoading && <p className="py-16 text-center text-stone-500">{labels.loading}</p>}
      {error && <p className="py-16 text-center text-red-400">{(error as Error).message}</p>}
      {geographies && (
        <>
          <div className="absolute top-5 right-5 z-10 flex flex-col overflow-hidden rounded-lg border border-stone-700 bg-stone-800/90 shadow">
            <button
              type="button"
              onClick={zoomIn}
              disabled={zoom >= ZOOM_MAX}
              title={labels.zoomIn}
              aria-label={labels.zoomIn}
              className="flex h-8 w-8 items-center justify-center text-stone-200 transition hover:bg-stone-700 disabled:opacity-40 disabled:hover:bg-transparent"
            >
              +
            </button>
            <div className="border-t border-stone-700" />
            <button
              type="button"
              onClick={zoomOut}
              disabled={zoom <= ZOOM_MIN}
              title={labels.zoomOut}
              aria-label={labels.zoomOut}
              className="flex h-8 w-8 items-center justify-center text-stone-200 transition hover:bg-stone-700 disabled:opacity-40 disabled:hover:bg-transparent"
            >
              −
            </button>
          </div>
          <svg
            ref={svgRef}
            viewBox={viewBox}
            className={`h-auto w-full touch-none ${zoom > ZOOM_MIN ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : ''}`}
            role="img"
            aria-label={labels.ariaLabel}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerLeave={endDrag}
            onPointerCancel={endDrag}
          >
            <path d={geographies.sphere} fill="#E0ECFF" stroke="#1c1917" strokeWidth={0.5} />
            {geographies.shapes.map((s, i) => {
              const count = s.code ? counts.get(s.code) ?? 0 : 0
              const clickable = count > 0
              return (
                <path
                  key={s.code ?? `x${i}`}
                  d={s.d}
                  fill={scale.colorFor(count)}
                  stroke="#0c0a09"
                  strokeWidth={0.4}
                  className={clickable ? 'cursor-pointer transition-opacity hover:opacity-80' : ''}
                  onMouseEnter={(e) => {
                    if (s.code) setHover({ code: s.code, x: e.clientX, y: e.clientY })
                    else if (s.label) setHover({ code: null, label: s.label, flagCode: s.flagCode, x: e.clientX, y: e.clientY })
                  }}
                  onMouseMove={(e) => (s.code || s.label) && setHover((h) => (h ? { ...h, x: e.clientX, y: e.clientY } : h))}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => s.code && handleCountryClick(s.code)}
                />
              )
            })}
          </svg>

          {hover && (
            <div
              className="pointer-events-none fixed z-50 rounded-lg border border-stone-700 bg-stone-950/95 px-3 py-1.5 text-sm shadow-xl"
              style={{ left: hover.x + 12, top: hover.y + 12 }}
            >
              <span className="inline-flex items-center gap-1.5 font-medium text-stone-100">
                <Flag code={hover.code ?? hover.flagCode} />
                {hover.code ? countryName(hover.code) : hover.label}
              </span>
              <span className="ml-2 text-stone-400">
                {hoverCount} {hoverCount === 1 ? labels.itemSingular : labels.itemPlural} · {hoverPct.toFixed(1)}%
              </span>
            </div>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-400">
            <span>{labels.countriesLegend}</span>
            {scale.legend.map((l) => (
              <span key={l.label} className="flex items-center gap-1.5">
                <span className="inline-block h-3 w-3 rounded-sm" style={{ backgroundColor: l.color }} />
                {l.label}
              </span>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
