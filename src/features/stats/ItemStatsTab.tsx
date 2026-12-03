import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ITEM_KIND_LABELS } from '../../types/db'
import { EmptyState } from '../../components/EmptyState'
import { Flag } from '../../components/Flag'
import { PackageIcon } from '../../components/icons'
import { Bar } from '../../components/StatsBar'
import { StatsCard } from '../../components/StatsCard'
import { StatsMasonry, type MasonryItem } from '../../components/StatsMasonry'
import { WorldMap } from '../../components/WorldMap'
import { countryName, formatMoney } from '../../lib/format'
import { COUNTRY_CONTINENT } from '../../lib/geoContinents'
import { useCoverUrls, useProducts } from '../products/queries'
import { computeItemStats, type PendingGroup } from './itemStats'

const COLLAPSED_ROWS = 10

const MAP_LABELS = {
  loading: 'Carregando mapa…',
  zoomIn: 'Ampliar',
  zoomOut: 'Reduzir',
  ariaLabel: 'Mapa dos países de origem',
  itemSingular: 'item',
  itemPlural: 'itens',
  countriesLegend: 'Itens por país:',
}

const PENDING_LABELS: Record<PendingGroup['key'], string> = {
  cost: 'Sem custo',
  price: 'Sem preço de venda',
  weight: 'Sem peso',
  photo: 'Sem foto',
}

const formatWeight = (grams: number) =>
  grams >= 1000
    ? `${(grams / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kg`
    : `${grams.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} g`

function Card({
  title,
  total,
  children,
}: {
  title: string
  /** Presente = lista longa, com "Ver todos". */
  total?: number
  children: (expanded: boolean) => React.ReactNode
}) {
  const [expanded, setExpanded] = useState(false)
  return (
    <StatsCard
      title={title}
      expanded={expanded}
      onToggleExpanded={total != null && total > COLLAPSED_ROWS ? () => setExpanded((v) => !v) : undefined}
      totalRows={total}
      viewAllLabel="Ver todos"
      viewLessLabel="Ver menos"
    >
      {children(expanded)}
    </StatsCard>
  )
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-stone-400">{label}</span>
      <span className="tabular-nums text-stone-200">{value}</span>
    </div>
  )
}

export function ItemStatsTab() {
  const { data: products, isLoading, error } = useProducts()
  const { data: covers } = useCoverUrls()
  const navigate = useNavigate()
  const [openPending, setOpenPending] = useState<PendingGroup['key'] | null>(null)
  const stats = useMemo(
    () => computeItemStats(products ?? [], covers ? new Set(Object.keys(covers)) : undefined),
    [products, covers],
  )

  if (isLoading) return <p className="text-sm text-stone-400">Carregando…</p>
  if (error) return <p className="text-sm text-red-400">{(error as Error).message}</p>
  if (stats.products === 0) return <EmptyState icon={PackageIcon} title="Nenhum item em estoque" />

  const maxProducts = Math.max(...stats.byKind.map((r) => r.products))
  const countries = [...stats.byCountry].sort((a, b) => b[1] - a[1])
  const weightKinds = stats.byKind.filter((r) => r.weightG > 0)

  const cards: MasonryItem[] = [
    {
      id: 'stock',
      weight: 'sm',
      node: (
        <Card title="Estoque">
          {() => (
            <div className="space-y-1.5">
              <Line label="Produtos" value={stats.products.toLocaleString('pt-BR')} />
              <Line label="Unidades" value={stats.units.toLocaleString('pt-BR')} />
              {stats.byKind.map((r) => (
                <Bar key={r.kind} label={ITEM_KIND_LABELS[r.kind]} value={r.products} max={maxProducts} />
              ))}
            </div>
          )}
        </Card>
      ),
    },
    {
      id: 'value',
      weight: 'md',
      node: (
        <Card title="Valor em estoque">
          {() => (
            <div className="space-y-1.5">
              <Line label="Custo" value={formatMoney(stats.cost)} />
              <Line label="Preço de venda" value={formatMoney(stats.sale)} />
              <Line label="Margem potencial" value={formatMoney(stats.margin)} />
              <table className="mt-2 w-full text-sm">
                <thead className="text-stone-500">
                  <tr>
                    <th className="pb-1 text-left font-medium">Tipo</th>
                    <th className="pb-1 text-right font-medium">Custo</th>
                    <th className="pb-1 text-right font-medium">Venda</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800 text-stone-300">
                  {stats.byKind.map((r) => (
                    <tr key={r.kind}>
                      <td className="py-1.5">{ITEM_KIND_LABELS[r.kind]}</td>
                      <td className="py-1.5 text-right tabular-nums">{formatMoney(r.cost)}</td>
                      <td className="py-1.5 text-right tabular-nums">{formatMoney(r.sale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="pt-1 text-xs text-stone-500">A margem considera somente os itens com custo e preço de venda.</p>
            </div>
          )}
        </Card>
      ),
    },
    {
      id: 'weight',
      weight: 'sm',
      show: weightKinds.length > 0,
      node: (
        <Card title="Peso">
          {() => (
            <div className="space-y-1.5">
              {weightKinds.map((r) => (
                <Line key={r.kind} label={ITEM_KIND_LABELS[r.kind]} value={formatWeight(r.weightG)} />
              ))}
              <Line label="Total" value={formatWeight(stats.weightG)} />
            </div>
          )}
        </Card>
      ),
    },
    {
      id: 'pending',
      weight: 'sm',
      node: (
        <Card title="Cadastro pendente">
          {() => (
            <div className="space-y-1.5">
              {stats.pending.map((group) => (
                <div key={group.key}>
                  <button
                    type="button"
                    disabled={group.products.length === 0}
                    aria-expanded={openPending === group.key}
                    onClick={() => setOpenPending((k) => (k === group.key ? null : group.key))}
                    className="flex w-full items-center justify-between gap-3 text-left text-sm text-stone-300 enabled:hover:text-amber-400 disabled:text-stone-500"
                  >
                    <span>{PENDING_LABELS[group.key]}</span>
                    <span className="tabular-nums">{group.products.length}</span>
                  </button>
                  {openPending === group.key && (
                    <ul className="mt-1 max-h-60 overflow-y-auto border-l border-stone-800 pl-3 text-sm">
                      {group.products.map((p) => (
                        <li key={p.id} className="truncate py-0.5">
                          <Link to={`/produtos/${p.id}`} className="text-stone-400 hover:text-amber-400">
                            {p.sku ? `${p.sku} · ` : ''}
                            {p.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      ),
    },
    {
      id: 'countries',
      weight: 'lg',
      show: countries.length > 0,
      node: (
        <Card title="Países de origem" total={countries.length}>
          {(expanded) => (
            <div className="space-y-1.5">
              {countries.slice(0, expanded ? undefined : COLLAPSED_ROWS).map(([code, count]) => (
                <Bar
                  key={code}
                  label={
                    <span className="inline-flex items-center gap-1.5">
                      <Flag code={code} />
                      {countryName(code)}
                    </span>
                  }
                  value={count}
                  max={countries[0][1]}
                />
              ))}
            </div>
          )}
        </Card>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      {countries.length > 0 && (
        <WorldMap
          counts={stats.byCountry}
          total={stats.products}
          labels={MAP_LABELS}
          onCountryClick={(code) => {
            const continent = COUNTRY_CONTINENT[code]
            if (continent) navigate(`/categorias/localizacao/${continent}/${code}`)
          }}
        />
      )}
      <StatsMasonry items={cards} />
    </div>
  )
}
