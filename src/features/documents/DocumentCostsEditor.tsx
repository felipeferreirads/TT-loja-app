import { Checkbox } from '../../components/Checkbox'
import { useConfirm } from '../../components/DialogProvider'
import { PlusIcon, TrashIcon } from '../../components/icons'
import { OptionSelect } from '../../components/OptionSelect'
import { formatMoney } from '../../lib/format'
import type { DocumentCost, DocumentCostCategory } from '../../types/db'
import { COST_CATEGORIES, costInBrl, costRowFilled, newCostRow, type CostRow } from './costs'
import { TABLE_WRAP, TBODY_ROW, TD, TH, THEAD_ROW } from './documentTable'
import { PAYMENT_CURRENCIES } from './totals'

const COST_LABELS: Record<DocumentCostCategory, string> = {
  goods: 'Produtos',
  freight: 'Frete',
  insurance: 'Seguro',
  tax: 'Imposto',
  fee: 'Taxa',
  service: 'Serviço',
  discount: 'Desconto',
  other: 'Outro',
}

/** Editor das linhas de custo da compra. */
export function DocumentCostsEditor({ rows, onChange }: { rows: CostRow[]; onChange: (rows: CostRow[]) => void }) {
  const confirm = useConfirm()
  const setRow = (id: string, patch: Partial<CostRow>) => onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  const categoryOptions = COST_CATEGORIES.map((c) => ({ value: c, label: COST_LABELS[c] }))

  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <div key={r.id} className="space-y-3 rounded-lg border border-stone-800 p-3">
          <div className="flex items-end gap-2">
            <label className="block w-full min-w-0">
              <span className="mb-1 block text-xs text-stone-400">{'Categoria'}</span>
              <OptionSelect
                value={r.category}
                ariaLabel={'Categoria'}
                options={categoryOptions}
                onChange={(v) => setRow(r.id, { category: v as DocumentCostCategory })}
              />
            </label>
            <button
              type="button"
              onClick={async () => {
                if (costRowFilled(r) && !(await confirm('Excluir esta linha de custo?', { danger: true }))) return
                onChange(rows.filter((x) => x.id !== r.id))
              }}
              className="mb-2 rounded p-1 text-stone-400 transition hover:bg-stone-800 hover:text-red-400"
              title={'Excluir custo'}
              aria-label={'Excluir custo'}
            >
              <TrashIcon />
            </button>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs text-stone-400">{'Descrição'}</span>
            <input value={r.description} onChange={(e) => setRow(r.id, { description: e.target.value })} className="input" />
          </label>
          <div className={`grid gap-3 ${r.currency === 'BRL' ? 'grid-cols-2' : 'grid-cols-3'}`}>
            <label className="block min-w-0">
              <span className="mb-1 block text-xs text-stone-400">{'Valor'}</span>
              <input inputMode="decimal" value={r.amount} onChange={(e) => setRow(r.id, { amount: e.target.value })} className="input" />
            </label>
            <label className="block min-w-0">
              <span className="mb-1 block text-xs text-stone-400">{'Moeda'}</span>
              <OptionSelect
                value={r.currency}
                ariaLabel={'Moeda'}
                options={PAYMENT_CURRENCIES.map((c) => ({ value: c, label: c }))}
                onChange={(v) => setRow(r.id, { currency: v })}
              />
            </label>
            {r.currency !== 'BRL' && (
              <label className="block min-w-0">
                <span className="mb-1 block text-xs text-stone-400">{'Câmbio'}</span>
                <input
                  inputMode="decimal"
                  value={r.exchange_rate}
                  onChange={(e) => setRow(r.id, { exchange_rate: e.target.value })}
                  className="input"
                />
              </label>
            )}
          </div>
          {r.category !== 'goods' && (
            <Checkbox checked={r.in_product_cost} onChange={(v) => setRow(r.id, { in_product_cost: v })}>
              {'Incluir no custo dos produtos'}
            </Checkbox>
          )}
        </div>
      ))}
      <button type="button" onClick={() => onChange([...rows, newCostRow()])} className="btn-secondary inline-flex items-center gap-1.5 text-sm">
        <PlusIcon /> {'Adicionar custo'}
      </button>
    </div>
  )
}

/** Tabela das linhas de custo na página do documento (somente leitura). */
export function DocumentCostsTable({ costs }: { costs: DocumentCost[] }) {
  return (
    <div className={TABLE_WRAP}>
      <table className="w-full text-sm">
        <thead>
          <tr className={THEAD_ROW}>
            <th className={TH}>{'Categoria'}</th>
            <th className={TH}>{'Descrição'}</th>
            <th className={`${TH} text-right`}>{'Valor'}</th>
          </tr>
        </thead>
        <tbody>
          {costs.map((c) => {
            const brl = c.currency === 'BRL' ? null : costInBrl(c)
            const sign = c.category === 'discount' ? '− ' : ''
            return (
              <tr key={c.id} className={TBODY_ROW}>
                <td className={`${TD} text-stone-300`}>{COST_LABELS[c.category]}</td>
                <td className={`${TD} text-stone-400`}>{c.description ?? '—'}</td>
                <td className={`${TD} text-right whitespace-nowrap text-stone-100 tabular-nums`}>
                  {c.amount != null ? `${sign}${formatMoney(c.amount, c.currency)}` : '—'}
                  {brl != null && <span className="block text-xs text-stone-500">{formatMoney(brl, 'BRL')}</span>}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
