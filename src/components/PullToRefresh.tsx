import { useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { PullToRefreshGesture } from './PullToRefreshGesture'
import { useTouchUi } from '../lib/useTouchUi'

/** Telas de lista em que puxar para atualizar faz sentido (formulários e o PDV ficam de fora: o refetch não deve mexer no que está sendo editado). */
const PULL_PATHS = new Set([
  '/',
  '/produtos',
  '/categorias',
  '/clientes',
  '/vendas',
  '/fornecedores',
  '/documentos',
  '/caixa',
  '/estatisticas',
  '/lixeira',
])
/** Consultas que ficam de fora da atualização: dados de referência quase imutáveis e URLs assinadas. */
const SKIP_KEYS = new Set([
  'store-category-cover',
  'document-file-url',
  'world-atlas-110m',
  'fx-ptax-today',
  'geocode-search',
  'subdivisions',
  'fossil-species-catalog',
  'geological-time',
])

/**
 * Puxar para atualizar da loja: o gesto e o indicador são de
 * `components/PullToRefreshGesture` (compartilhado com o catálogo); aqui ficam as
 * rotas e o que revalidar. A loja não tem fila offline, então só bloqueia sem rede.
 */
export function PullToRefresh() {
  const touchUi = useTouchUi()
  const { pathname } = useLocation()
  const queryClient = useQueryClient()
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname

  return (
    <PullToRefreshGesture
      enabled={touchUi && PULL_PATHS.has(path)}
      onRefresh={() =>
        queryClient.invalidateQueries({
          refetchType: 'active',
          predicate: (q) => typeof q.queryKey[0] !== 'string' || !SKIP_KEYS.has(q.queryKey[0]),
        })
      }
      getBlocker={() => (navigator.onLine ? null : 'offline')}
      labels={{
        pull: 'Puxe para atualizar',
        release: 'Solte para atualizar',
        refreshing: 'Atualizando…',
        blocked: 'Aguardando a sincronização das alterações',
        offline: 'Sem conexão',
      }}
    />
  )
}
