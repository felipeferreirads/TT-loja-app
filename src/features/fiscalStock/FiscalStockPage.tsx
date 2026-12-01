import { Fragment, useCallback, useEffect, useMemo, useState, type ReactElement } from 'react'
import { Link } from 'react-router-dom'
import { useConfirm } from '../../components/DialogProvider'
import { useToast } from '../../components/ToastProvider'
import { EmptyState } from '../../components/EmptyState'
import {
  CashIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  DownloadIcon,
  ListBulletIcon,
  PlusIcon,
  ScaleIcon,
  StockInIcon,
  StockOutIcon,
  TrashIcon,
  WarningIcon,
  type IconProps,
} from '../../components/icons'
import { formatDate, formatMoney } from '../../lib/format'
import { downloadCsv } from '../products/export/csv'
import { TABLE_WRAP, TBODY_ROW, TD, TFOOT_ROW, TH, THEAD_ROW } from '../documents/documentTable'
import { AdjustmentDialog } from './AdjustmentDialog'
import { LinesView } from './LinesView'
import {
  createStockAdjustment,
  deleteStockAdjustment,
  fetchFiscalDetail,
  fetchFiscalQuality,
  fetchFiscalStock,
  type StockAdjustmentInput,
} from './api'
import {
  FISCAL_PERIOD_LABELS,
  adjustmentDescription,
  fiscalPeriod,
  fiscalTotals,
  formatKg,
  inventoryCsv,
  qualityIssues,
  type FiscalEvent,
  type FiscalPeriodPreset,
  type FiscalQuality,
  type FiscalStockRow,
} from './fiscalStock'

const KIND_LABELS: Record<FiscalEvent['kind'], string> = { entry: 'Entrada', sale: 'Venda', adjustment: 'Baixa' }
const KIND_STYLE: Record<FiscalEvent['kind'], string> = {
  entry: 'bg-emerald-900/40 text-emerald-300',
  sale: 'bg-sky-900/40 text-sky-300',
  adjustment: 'bg-amber-900/40 text-amber-300',
}

type KindFilter = 'all' | FiscalEvent['kind']

/** Filtro das linhas de movimento: só ícones, o rótulo vai em `title`/`aria-label`. */
const KIND_FILTERS: { value: KindFilter; label: string; Icon: (p: IconProps) => ReactElement; active: string }[] = [
  { value: 'all', label: 'Todos os movimentos', Icon: ListBulletIcon, active: 'bg-stone-600 text-stone-100' },
  { value: 'entry', label: 'Somente entradas', Icon: StockInIcon, active: 'bg-emerald-900/60 text-emerald-300' },
  { value: 'sale', label: 'Somente vendas', Icon: CashIcon, active: 'bg-sky-900/60 text-sky-300' },
  { value: 'adjustment', label: 'Somente baixas', Icon: StockOutIcon, active: 'bg-amber-900/60 text-amber-300' },
]

export function FiscalStockPage() {
  const confirm = useConfirm()
  const toast = useToast()
  const [view, setView] = useState<'material' | 'lines'>('material')
  const [kindFilter, setKindFilter] = useState<KindFilter>('all')
  const [preset, setPreset] = useState<FiscalPeriodPreset>('year')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [rows, setRows] = useState<FiscalStockRow[]>([])
  const [quality, setQuality] = useState<FiscalQuality | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [detail, setDetail] = useState<FiscalEvent[] | null>(null)
  const [adjusting, setAdjusting] = useState<string | null>(null) // texto inicial do material; '' = em branco

  const range = useMemo(
    () => (preset === 'custom' ? { from: customFrom || null, to: customTo || null } : fiscalPeriod(preset)),
    [preset, customFrom, customTo],
  )

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [stock, q] = await Promise.all([fetchFiscalStock(range.from, range.to), fetchFiscalQuality()])
      setRows(stock)
      setQuality(q)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }, [range.from, range.to])

  useEffect(() => {
    void load()
  }, [load])

  const loadDetail = useCallback(
    async (key: string) => {
      setDetail(null)
      try {
        setDetail(await fetchFiscalDetail(key, range.from, range.to))
      } catch (err) {
        toast.error(err instanceof Error ? err.message : String(err))
        setDetail([])
      }
    },
    [range.from, range.to, toast],
  )

  const toggle = (key: string) => {
    if (expanded === key) return setExpanded(null)
    setExpanded(key)
    void loadDetail(key)
  }

  const handleSaveAdjustment = async (input: StockAdjustmentInput) => {
    await createStockAdjustment(input)
    setAdjusting(null)
    toast.success('Baixa registrada.')
    await load()
    if (expanded) void loadDetail(expanded)
  }

  const handleDeleteAdjustment = async (id: string) => {
    if (!(await confirm('Excluir esta baixa? O peso volta para o saldo do material.', { danger: true }))) return
    try {
      await deleteStockAdjustment(id)
      toast.success('Baixa excluída.')
      await load()
      if (expanded) void loadDetail(expanded)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err))
    }
  }

  const handleExport = () => {
    const stamp = `${range.from ?? 'inicio'}_${range.to ?? 'hoje'}`
    downloadCsv(`estoque-fiscal_${stamp}.csv`, inventoryCsv(rows))
  }

  // O filtro vale só para a lista de movimentos; saldos e totais da tabela continuam somando tudo.
  const visibleDetail = useMemo(
    () => (detail ?? []).filter((ev) => kindFilter === 'all' || ev.kind === kindFilter),
    [detail, kindFilter],
  )

  const totals = fiscalTotals(rows)
  const issues = qualityIssues(quality)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-stone-100">
            <ScaleIcon className="h-5 w-5" /> Estoque fiscal
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-stone-500">
            Saldo em quilos por material: entradas das notas de revenda, menos as vendas (quantidade × peso do produto) e as
            baixas. O custo médio é ponderado pelas entradas até a data final; confirme o critério de valoração com o contador.
          </p>
        </div>
        <div className={`flex gap-2 ${view === 'material' ? '' : 'hidden'}`}>
          <button type="button" onClick={() => setAdjusting('')} className="btn-secondary inline-flex items-center gap-1.5 text-sm">
            <PlusIcon /> Registrar baixa
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={rows.length === 0}
            className="btn-secondary inline-flex items-center gap-1.5 text-sm"
            title="Baixa o saldo por material em CSV, para o contador"
          >
            <DownloadIcon /> Exportar CSV
          </button>
        </div>
      </div>

      <div className="flex gap-1.5">
        {(['material', 'lines'] as const).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setView(v)}
            className={`rounded-lg px-3 py-1.5 text-sm transition ${
              view === v ? 'bg-stone-700 text-stone-100' : 'text-stone-400 hover:bg-stone-900 hover:text-stone-200'
            }`}
          >
            {v === 'material' ? 'Por material' : 'Por linha da nota'}
          </button>
        ))}
      </div>

      {view === 'lines' ? (
        <LinesView />
      ) : (
        <>
      <div className="flex flex-wrap items-end gap-2">
        {(Object.keys(FISCAL_PERIOD_LABELS) as FiscalPeriodPreset[]).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPreset(p)}
            className={`rounded-full px-3 py-1 text-sm transition ${
              preset === p ? 'bg-amber-600 text-white' : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
            }`}
          >
            {FISCAL_PERIOD_LABELS[p]}
          </button>
        ))}
        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <label className="flex items-center gap-2 text-sm text-stone-400">
              <span>De</span>
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="input h-8 min-h-0 w-40 py-0"
              />
            </label>
            <label className="flex items-center gap-2 text-sm text-stone-400">
              <span>Até</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="input h-8 min-h-0 w-40 py-0"
              />
            </label>
          </div>
        )}
        <div
          role="group"
          aria-label="Filtrar movimentos dos materiais"
          className="ml-auto inline-flex gap-0.5 rounded-lg border border-stone-700 bg-stone-800 p-0.5"
        >
          {KIND_FILTERS.map(({ value, label, Icon, active }) => (
            <button
              key={value}
              type="button"
              onClick={() => setKindFilter(value)}
              title={label}
              aria-label={label}
              aria-pressed={kindFilter === value}
              className={`inline-flex h-7 w-8 items-center justify-center rounded-md text-base transition ${
                kindFilter === value ? active : 'text-stone-400 hover:bg-stone-700 hover:text-stone-200'
              }`}
            >
              <Icon />
            </button>
          ))}
        </div>
      </div>

      {issues.length > 0 && (
        <div className="rounded-lg border border-amber-700/50 bg-amber-950/20 p-3 text-sm">
          <p className="flex items-center gap-1.5 font-medium text-amber-300">
            <WarningIcon className="h-4 w-4" /> Dados faltando: o saldo pode estar impreciso
          </p>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-stone-300">
            {issues.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
          <p className="mt-1.5 text-xs text-stone-500">
            Complete os dados nas linhas das <Link to="/documentos" className="link">notas</Link> e no peso e mineral dos produtos.
            Esses itens não entram no saldo.
          </p>
        </div>
      )}

      {error && <p className="text-sm text-red-400">{error}</p>}
      {loading && rows.length === 0 && <p className="text-sm text-stone-500">Carregando…</p>}
      {!loading && !error && rows.length === 0 && (
        <EmptyState
          icon={ScaleIcon}
          title="Nenhum material no período"
          description="O painel usa as linhas de revenda das notas de entrada da loja, com material e peso em kg."
        />
      )}

      {rows.length > 0 && (
        <div className={TABLE_WRAP}>
          <table className="w-full text-sm">
            <thead>
              <tr className={THEAD_ROW}>
                <th className={TH}>Material</th>
                <th className={`${TH} text-right`}>Saldo inicial (kg)</th>
                <th className={`${TH} text-right`}>Entradas (kg)</th>
                <th className={`${TH} text-right`}>Vendas (kg)</th>
                <th className={`${TH} text-right`}>Baixas (kg)</th>
                <th className={`${TH} text-right`}>Saldo final (kg)</th>
                <th className={`${TH} text-right`}>Custo médio (R$/kg)</th>
                <th className={`${TH} text-right`}>Valor em estoque</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const open = expanded === r.material_key
                const negative = r.closing_kg < -0.0005
                return (
                  <Fragment key={r.material_key}>
                    <tr className={`${TBODY_ROW} cursor-pointer`} onClick={() => toggle(r.material_key)}>
                      <td className={TD}>
                        <span className="flex items-center gap-1.5 font-medium text-stone-100">
                          {open ? <ChevronDownIcon className="h-3.5 w-3.5 text-stone-500" /> : <ChevronRightIcon className="h-3.5 w-3.5 text-stone-500" />}
                          {r.material_name}
                        </span>
                        <span className="ml-5 block text-xs text-stone-500">
                          {r.notes_count} {r.notes_count === 1 ? 'nota' : 'notas'}
                          {r.ncms ? ` · NCM ${r.ncms}` : ''}
                        </span>
                      </td>
                      <td className={`${TD} text-right text-stone-400 tabular-nums`}>{formatKg(r.opening_kg)}</td>
                      <td className={`${TD} text-right text-stone-300 tabular-nums`}>{formatKg(r.entries_kg)}</td>
                      <td className={`${TD} text-right text-stone-300 tabular-nums`}>{formatKg(r.sales_kg)}</td>
                      <td className={`${TD} text-right text-stone-300 tabular-nums`}>{formatKg(r.adjustments_kg)}</td>
                      <td
                        className={`${TD} text-right font-semibold tabular-nums ${negative ? 'text-red-400' : 'text-stone-100'}`}
                        title={negative ? 'Saldo negativo: há saída sem entrada correspondente (material diferente na nota e no produto?)' : undefined}
                      >
                        {formatKg(r.closing_kg)}
                      </td>
                      <td className={`${TD} text-right whitespace-nowrap text-stone-300 tabular-nums`}>
                        {r.avg_cost_per_kg != null ? formatMoney(r.avg_cost_per_kg) : '—'}
                      </td>
                      <td className={`${TD} text-right font-semibold whitespace-nowrap text-amber-400 tabular-nums`}>
                        {formatMoney(r.stock_value)}
                      </td>
                    </tr>
                    {open && (
                      <tr className="border-t border-stone-800 bg-stone-950/40">
                        <td colSpan={8} className="px-4 py-3">
                          {detail == null && <p className="text-sm text-stone-500">Carregando…</p>}
                          {detail != null && detail.length === 0 && <p className="text-sm text-stone-500">Nenhum movimento no período.</p>}
                          {detail != null && detail.length > 0 && visibleDetail.length === 0 && (
                            <p className="text-sm text-stone-500">Nenhum movimento deste tipo no período.</p>
                          )}
                          {detail != null && visibleDetail.length > 0 && (
                            <ul className="divide-y divide-stone-800 text-sm">
                              {visibleDetail.map((ev, i) => (
                                <li key={`${ev.kind}-${ev.entity_id}-${i}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
                                  <span className="w-20 shrink-0 text-xs text-stone-500">{formatDate(ev.event_date)}</span>
                                  <span className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-medium ${KIND_STYLE[ev.kind]}`}>{KIND_LABELS[ev.kind]}</span>
                                  <span className="min-w-0 flex-1 truncate text-stone-300">
                                    {ev.kind === 'entry' && ev.entity_id ? (
                                      <Link to={`/documentos/${ev.entity_id}`} className="link">
                                        {ev.description}
                                      </Link>
                                    ) : ev.kind === 'sale' && ev.entity_id ? (
                                      <Link to={`/produtos/${ev.entity_id}`} className="link">
                                        {ev.description}
                                      </Link>
                                    ) : ev.kind === 'adjustment' ? (
                                      adjustmentDescription(ev.description)
                                    ) : (
                                      ev.description
                                    )}
                                  </span>
                                  <span className="shrink-0 tabular-nums text-stone-300">
                                    {ev.kind === 'entry' ? '+' : '−'}
                                    {ev.kg == null ? 'sem peso' : `${formatKg(ev.kg)} kg`}
                                  </span>
                                  {ev.kind === 'entry' && (
                                    <span className="w-24 shrink-0 text-right tabular-nums text-stone-500">{formatMoney(ev.amount)}</span>
                                  )}
                                  {ev.kind === 'adjustment' && ev.entity_id && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteAdjustment(ev.entity_id!)}
                                      className="rounded p-1 text-stone-500 transition hover:bg-stone-800 hover:text-red-400"
                                      title="Excluir baixa"
                                      aria-label="Excluir baixa"
                                    >
                                      <TrashIcon />
                                    </button>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                          <button
                            type="button"
                            onClick={() => setAdjusting(r.material_key === 'none' ? '' : r.material_name)}
                            className="mt-2 inline-flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300"
                          >
                            <PlusIcon className="h-3 w-3" /> Registrar baixa deste material
                          </button>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
            <tfoot>
              <tr className={TFOOT_ROW}>
                <td className={`${TD} text-xs font-medium text-stone-400`}>Total</td>
                <td className={`${TD} text-right text-stone-400 tabular-nums`}>{formatKg(totals.opening_kg)}</td>
                <td className={`${TD} text-right text-stone-300 tabular-nums`}>{formatKg(totals.entries_kg)}</td>
                <td className={`${TD} text-right text-stone-300 tabular-nums`}>{formatKg(totals.sales_kg)}</td>
                <td className={`${TD} text-right text-stone-300 tabular-nums`}>{formatKg(totals.adjustments_kg)}</td>
                <td className={`${TD} text-right font-semibold text-stone-100 tabular-nums`}>{formatKg(totals.closing_kg)}</td>
                <td className={TD} />
                <td className={`${TD} text-right font-semibold whitespace-nowrap text-amber-400 tabular-nums`}>{formatMoney(totals.stock_value)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {adjusting != null && (
        <AdjustmentDialog initialMaterial={adjusting} onSave={handleSaveAdjustment} onClose={() => setAdjusting(null)} />
      )}
        </>
      )}
    </div>
  )
}
