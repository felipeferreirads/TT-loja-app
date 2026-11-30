import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { EmptyState } from '../../components/EmptyState'
import { ScaleIcon } from '../../components/icons'
import { formatDate, formatMoney } from '../../lib/format'
import { TABLE_WRAP, TBODY_ROW, TD, TFOOT_ROW, TH, THEAD_ROW } from '../documents/documentTable'
import { FISCAL_LINES_KEY, fetchFiscalLines } from './api'
import { formatKg, shortDocLabel } from './fiscalStock'

/**
 * Posição atual de cada linha de revenda das notas de entrada: quanto entrou,
 * quanto já virou produto, quanto foi vendido e quanto ainda é granel. O vínculo
 * vem do campo "Linha da nota de origem" do produto. Não depende do período.
 */
export function LinesView() {
  const { data: lines = [], isLoading, error } = useQuery({ queryKey: FISCAL_LINES_KEY, queryFn: fetchFiscalLines, staleTime: 0 })

  if (isLoading) return <p className="text-sm text-stone-500">Carregando…</p>
  if (error) return <p className="text-sm text-red-400">{error instanceof Error ? error.message : String(error)}</p>
  if (lines.length === 0) {
    return (
      <EmptyState
        icon={ScaleIcon}
        title="Nenhuma linha de revenda"
        description="As linhas vêm das notas de entrada da loja com destino Revenda e peso em kg."
      />
    )
  }

  const sum = (pick: (l: (typeof lines)[number]) => number) => lines.reduce((acc, l) => acc + pick(l), 0)
  const withoutWeight = sum((l) => l.products_without_weight)

  return (
    <div className="space-y-3">
      <p className="max-w-2xl text-sm text-stone-500">
        Posição atual de cada linha de nota, sem filtro de período. Para ligar um produto a uma linha, use o campo
        "Linha da nota de origem" na ficha do produto. "Convertido" soma as unidades em estoque e as vendidas, vezes o peso de cada
        unidade; o granel restante é o que entrou e ainda não virou produto (perdas de corte e polimento entram como baixa).
      </p>
      {withoutWeight > 0 && (
        <p className="text-sm text-amber-300">
          {withoutWeight} {withoutWeight === 1 ? 'produto vinculado está sem peso' : 'produtos vinculados estão sem peso'} e não {withoutWeight === 1 ? 'entra' : 'entram'} nos kg.
        </p>
      )}
      <div className={TABLE_WRAP}>
        <table className="w-full text-sm">
          <thead>
            <tr className={THEAD_ROW}>
              <th className={TH}>Nota / linha</th>
              <th className={TH}>Material</th>
              <th className={`${TH} text-right`}>Entrada (kg)</th>
              <th className={`${TH} text-right`}>Convertido (kg)</th>
              <th className={`${TH} text-right`}>Vendido (kg)</th>
              <th className={`${TH} text-right`}>Em estoque (kg)</th>
              <th className={`${TH} text-right`}>Granel restante (kg)</th>
              <th className={`${TH} text-right`}>Custo de aquisição (R$/kg)</th>
              <th className={`${TH} text-right`}>Produtos</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => {
              const over = l.bulk_kg < -0.0005
              return (
                <tr key={l.item_id} className={TBODY_ROW}>
                  <td className={TD}>
                    <Link to={`/documentos/${l.document_id}`} className="link font-medium">
                      {shortDocLabel(l.doc_label)}
                    </Link>
                    <span className="block text-xs text-stone-500">
                      {formatDate(l.event_date)} · {l.description}
                    </span>
                  </td>
                  <td className={`${TD} text-stone-300`}>{l.material_name}</td>
                  <td className={`${TD} text-right text-stone-300 tabular-nums`}>{formatKg(l.entry_kg)}</td>
                  <td className={`${TD} text-right text-stone-300 tabular-nums`}>{formatKg(l.allocated_kg)}</td>
                  <td className={`${TD} text-right text-stone-300 tabular-nums`}>{formatKg(l.sold_kg)}</td>
                  <td className={`${TD} text-right text-stone-300 tabular-nums`}>{formatKg(l.stock_kg)}</td>
                  <td
                    className={`${TD} text-right font-semibold tabular-nums ${over ? 'text-red-400' : 'text-stone-100'}`}
                    title={over ? 'Os produtos ligados somam mais peso do que a linha tinha' : undefined}
                  >
                    {formatKg(l.bulk_kg)}
                  </td>
                  <td className={`${TD} text-right whitespace-nowrap text-stone-300 tabular-nums`}>
                    {l.cost_per_kg != null ? formatMoney(l.cost_per_kg) : '—'}
                  </td>
                  <td className={`${TD} text-right text-stone-400 tabular-nums`}>{l.products_count}</td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr className={TFOOT_ROW}>
              <td className={`${TD} text-xs font-medium text-stone-400`} colSpan={2}>
                Total
              </td>
              <td className={`${TD} text-right text-stone-300 tabular-nums`}>{formatKg(sum((l) => l.entry_kg))}</td>
              <td className={`${TD} text-right text-stone-300 tabular-nums`}>{formatKg(sum((l) => l.allocated_kg))}</td>
              <td className={`${TD} text-right text-stone-300 tabular-nums`}>{formatKg(sum((l) => l.sold_kg))}</td>
              <td className={`${TD} text-right text-stone-300 tabular-nums`}>{formatKg(sum((l) => l.stock_kg))}</td>
              <td className={`${TD} text-right font-semibold text-stone-100 tabular-nums`}>{formatKg(sum((l) => l.bulk_kg))}</td>
              <td className={TD} />
              <td className={`${TD} text-right text-stone-400 tabular-nums`}>{sum((l) => l.products_count)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}
