import { useEffect, useState } from 'react'

/**
 * Masonry determinístico para as abas de Estatísticas.
 *
 * Por que não `columns-1 lg:columns-2` (o que havia antes): o CSS
 * multi-column trata os cards como UM fluxo e corta em N colunas
 * **balanceando altura**. Expandir um card (ex.: "Ver todos" nos 60 países)
 * muda a altura total, o ponto de corte desce e os cards de baixo PULAM de
 * coluna — não dá pra prever nem controlar onde cada card fica.
 *
 * Aqui a coluna de cada card é decidida em JS, uma vez, a partir de um peso
 * DECLARADO (`weight`), não da altura medida: nada de ResizeObserver, nada de
 * relayout ao expandir. Expandir um card estica só a coluna dele; os vizinhos
 * das outras colunas ficam exatamente onde estavam — que é o comportamento
 * que a gente quer ao abrir uma lista longa.
 */

export type CardWeight = 'sm' | 'md' | 'lg'

/** Custo relativo de altura de cada card, usado só para distribuir nas colunas. */
const WEIGHT_COST: Record<CardWeight, number> = { sm: 1, md: 2, lg: 3 }

export interface MasonryItem {
  /** Chave estável de reconciliação — não muda quando o card expande. */
  id: string
  node: React.ReactNode
  /** Altura esperada do card: 'sm' ≈ lista de 4-5 linhas, 'lg' ≈ tabela/top 10. */
  weight?: CardWeight
  /** `false` omite o card sem tirá-lo da lista (mantém a ordem legível no JSX). */
  show?: boolean
}

/**
 * Nº de colunas por breakpoint. Casa com os breakpoints do Tailwind
 * (`lg` = 1024px, `2xl` = 1536px) — a distribuição é JS, então precisa do
 * matchMedia em vez de classe utilitária.
 */
function useColumnCount(): number {
  const [count, setCount] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return 2
    if (window.matchMedia('(min-width: 1536px)').matches) return 3
    return window.matchMedia('(min-width: 1024px)').matches ? 2 : 1
  })

  useEffect(() => {
    if (!window.matchMedia) return
    const wide = window.matchMedia('(min-width: 1536px)')
    const medium = window.matchMedia('(min-width: 1024px)')
    const update = () => setCount(wide.matches ? 3 : medium.matches ? 2 : 1)
    update()
    wide.addEventListener('change', update)
    medium.addEventListener('change', update)
    return () => {
      wide.removeEventListener('change', update)
      medium.removeEventListener('change', update)
    }
  }, [])

  return count
}

/**
 * Distribui na ordem declarada, sempre na coluna de menor peso acumulado
 * (empate → coluna mais à esquerda). Preserva a leitura em Z para cards de
 * peso igual e evita a coluna gigante ao lado da coluna vazia.
 */
export function distributeItems<T extends { weight?: CardWeight }>(items: T[], columns: number): T[][] {
  const buckets: T[][] = Array.from({ length: columns }, () => [])
  const load = new Array<number>(columns).fill(0)
  for (const item of items) {
    let target = 0
    for (let i = 1; i < columns; i++) if (load[i] < load[target]) target = i
    buckets[target].push(item)
    load[target] += WEIGHT_COST[item.weight ?? 'md']
  }
  return buckets
}

export function StatsMasonry({ items }: { items: MasonryItem[] }) {
  const columns = useColumnCount()
  const visible = items.filter((i) => i.show !== false)
  const buckets = distributeItems(visible, columns)

  return (
    <div className="grid items-start gap-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {buckets.map((bucket, i) => (
        <div key={i} className="flex min-w-0 flex-col gap-4">
          {bucket.map((item) => (
            <div key={item.id} className="min-w-0">
              {item.node}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
