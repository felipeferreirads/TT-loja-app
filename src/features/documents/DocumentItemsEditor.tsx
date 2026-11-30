// Copiado do catálogo pessoal (`src/features/documents/DocumentItemsEditor.tsx`), sem i18n.
import { useState, type ReactNode } from 'react'
import { useAlert, useConfirm } from '../../components/DialogProvider'
import { allocateExtras, type AllocationBasis } from './nfeAllocation'
import { PlusIcon, TrashIcon } from '../../components/icons'
import { formatMoney } from '../../lib/format'
import { OptionSelect } from '../../components/OptionSelect'
import { SuggestInput } from '../../components/SuggestInput'
import { searchMineralNames } from '../../lib/mineralReference'
import { ITEM_DESTINATIONS, ITEM_UNITS, isMassUnit, normalizeUnit, weightKgFromUnit } from './itemUnits'
import type { DocumentItem } from '../../types/db'
import type { DocumentItemInput } from './api'
import type { NfeItem } from './nfeXml'
import { TableMoreRow, useRowLimit } from './TableMoreRow'
import { TABLE_WRAP, TBODY_ROW, TD, TFOOT_ROW, TH, THEAD_ROW, UNIT_CHIP } from './documentTable'

/** Linha da nota como o formulário a edita (texto nos campos numéricos). */
export interface ItemRow {
  id: string
  product_code: string
  description: string
  ncm: string
  cfop: string
  unit: string
  quantity: string
  unit_price: string
  total: string
  /** '' = não definido; senão 'resale' | 'collection' | 'consumption'. */
  destination: string
  material_label: string
  /** Vínculo com o Atlas Mineral; resolvido ao salvar quando vazio. */
  material_ref_id: string
  /** Só vale para unidade que não é de massa; nas de massa o peso é calculado. */
  net_weight_kg: string
  /** Custo de aquisição da linha (com frete e impostos); vazio = igual ao valor total. */
  landed_total: string
  cst: string
  icms_rate: string
}

/** Destino de uma linha nova. Na loja a linha nasce como revenda (o painel fiscal só conta revenda). */
const DEFAULT_DESTINATION = 'resale'

export const newItemRow = (): ItemRow => ({
  id: crypto.randomUUID(),
  product_code: '',
  description: '',
  ncm: '',
  cfop: '',
  unit: '',
  quantity: '',
  unit_price: '',
  total: '',
  destination: DEFAULT_DESTINATION,
  material_label: '',
  material_ref_id: '',
  net_weight_kg: '',
  landed_total: '',
  cst: '',
  icms_rate: '',
})

const fetchMaterialSuggestions = (q: string) => searchMineralNames(q)

const UNIT_NAMES: Record<(typeof ITEM_UNITS)[number], string> = {
  UN: 'Unidade',
  PC: 'Peça',
  KG: 'Quilograma',
  G: 'Grama',
  TON: 'Tonelada',
  CT: 'Quilate',
  CX: 'Caixa',
  PAR: 'Par',
  M: 'Metro',
  M2: 'Metro quadrado',
  M3: 'Metro cúbico',
  L: 'Litro',
}

const DESTINATION_NAMES: Record<(typeof ITEM_DESTINATIONS)[number], string> = {
  resale: 'Revenda',
  collection: 'Coleção pessoal',
  consumption: 'Uso e consumo',
}

/**
 * Só os dígitos, cortados no tamanho máximo DEPOIS de limpar. Sem `maxLength`
 * no campo: o navegador cortaria o texto colado antes da limpeza (ex.:
 * "7103.10.00" virava "7103.10" → "710310").
 */
export const digitsOnly = (value: string, max: number) => value.replace(/\D/g, '').slice(0, max)

const numStr = (n: number | null) => (n == null ? '' : n.toString())

export function itemRowFrom(i: DocumentItem | NfeItem, id: string = 'id' in i ? i.id : crypto.randomUUID()): ItemRow {
  // Linha gravada traz o destino real (nulo = não definido); linha vinda do XML usa o padrão.
  const saved = 'id' in i ? i : null
  return {
    destination: saved ? (saved.destination ?? '') : DEFAULT_DESTINATION,
    material_label: saved?.material_label ?? '',
    material_ref_id: saved?.material_ref_id ?? '',
    net_weight_kg: numStr(saved?.net_weight_kg ?? null),
    landed_total: numStr(i.landed_total),
    cst: i.cst ?? '',
    icms_rate: numStr(i.icms_rate),
    id,
    product_code: i.product_code ?? '',
    description: i.description ?? '',
    ncm: i.ncm ?? '',
    cfop: i.cfop ?? '',
    unit: normalizeUnit(i.unit) ?? '',
    quantity: numStr(i.quantity),
    unit_price: numStr(i.unit_price),
    total: numStr(i.total),
  }
}

const txt = (s: string) => (s.trim() === '' ? null : s.trim())
const num = (s: string) => {
  if (s.trim() === '') return null
  const n = Number(s.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

/** Quantidade × valor unitário, arredondado a centavos (nulo se faltar um dos dois). */
export function computedItemTotal(row: Pick<ItemRow, 'quantity' | 'unit_price'>): number | null {
  const q = num(row.quantity)
  const u = num(row.unit_price)
  return q == null || u == null ? null : Math.round(q * u * 100) / 100
}

/** Peso da linha: calculado nas unidades de massa; nas demais, o valor digitado. */
export function itemWeightKg(r: Pick<ItemRow, 'unit' | 'quantity' | 'net_weight_kg'>): number | null {
  return isMassUnit(r.unit) ? weightKgFromUnit(r.unit, num(r.quantity)) : num(r.net_weight_kg)
}

/** Linha tem algum dado digitado (linhas em branco não são gravadas; o destino sozinho não conta). */
export const itemRowFilled = (r: ItemRow) =>
  [r.product_code, r.description, r.ncm, r.cfop, r.unit, r.quantity, r.unit_price, r.total, r.material_label, r.net_weight_kg].some(
    (v) => v.trim() !== '',
  )

/** Linhas preenchidas no formato da API; total vazio vira quantidade × valor unitário. */
export function itemInputs(rows: ItemRow[]): DocumentItemInput[] {
  return rows.filter(itemRowFilled).map((r) => ({
    id: r.id,
    product_code: txt(r.product_code),
    description: txt(r.description),
    ncm: txt(r.ncm),
    cfop: txt(r.cfop),
    unit: normalizeUnit(r.unit),
    quantity: num(r.quantity),
    unit_price: num(r.unit_price),
    total: num(r.total) ?? computedItemTotal(r),
    destination: ITEM_DESTINATIONS.find((d) => d === r.destination) ?? null,
    material_label: txt(r.material_label),
    material_ref_id: txt(r.material_label) ? r.material_ref_id || null : null,
    net_weight_kg: itemWeightKg(r),
    landed_total: num(r.landed_total),
    cst: txt(r.cst)?.toUpperCase() ?? null,
    icms_rate: num(r.icms_rate),
  }))
}

/** Soma dos totais das linhas (nulo sem nenhum total). */
export function itemsSum(rows: Pick<DocumentItemInput, 'total'>[]): number | null {
  const totals = rows.map((r) => r.total).filter((v): v is number => v != null)
  return totals.length === 0 ? null : Math.round(totals.reduce((a, b) => a + b, 0) * 100) / 100
}

/** Editor das linhas de produto da NF-e (quadro "Dados dos produtos" do DANFE). */
export function DocumentItemsEditor({
  rows,
  onChange,
  allocatable = null,
}: {
  rows: ItemRow[]
  onChange: (rows: ItemRow[]) => void
  /** Frete + impostos e taxas do documento (R$) disponíveis para ratear nas linhas; nulo = sem valor ou moeda diferente de R$. */
  allocatable?: number | null
}) {
  const confirm = useConfirm()
  const alert = useAlert()
  const [basis, setBasis] = useState<AllocationBasis>('value')

  /** Soma o frete e os impostos do documento ao valor de cada linha (custo de aquisição), pelo valor ou pelo peso. */
  const handleAllocate = async () => {
    if (allocatable == null || allocatable <= 0) return
    const filled = rows.filter(itemRowFilled)
    const lineTotal = (r: ItemRow) => num(r.total) ?? computedItemTotal(r)
    const shares = allocateExtras(
      filled.map((r) => ({ total: lineTotal(r), weightKg: itemWeightKg(r) })),
      allocatable,
      basis,
    )
    if (!shares) {
      await alert(
        basis === 'weight'
          ? 'Para ratear pelo peso, todas as linhas precisam ter peso em kg.'
          : 'Para ratear pelo valor, as linhas precisam ter valor total ou quantidade e valor unitário.',
      )
      return
    }
    if (filled.some((r) => r.landed_total.trim() !== '') && !(await confirm('Substituir o custo de aquisição já preenchido nas linhas?'))) return
    let idx = 0
    onChange(
      rows.map((r) =>
        itemRowFilled(r) ? { ...r, landed_total: String(Math.round(((lineTotal(r) ?? 0) + shares[idx++]) * 100) / 100) } : r,
      ),
    )
  }
  const setRow = (id: string, patch: Partial<ItemRow>) => onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  const total = itemsSum(itemInputs(rows))
  const unitOptions = (current: string) => [
    { value: '', label: 'Não definida' },
    ...ITEM_UNITS.map((u) => ({ value: u, label: `${u} · ${UNIT_NAMES[u]}` })),
    // Unidade fora da lista (ex.: vinda do XML): continua selecionável, não é descartada.
    ...(current && !(ITEM_UNITS as readonly string[]).includes(current) ? [{ value: current, label: current }] : []),
  ]
  const destinationOptions = [
    { value: '', label: 'Não definido' },
    ...ITEM_DESTINATIONS.map((d) => ({ value: d, label: DESTINATION_NAMES[d] })),
  ]

  return (
    <div className="space-y-3">
      <span className="block text-xs text-stone-400">{'Produtos da nota'}</span>
      {rows.length === 0 && <p className="text-sm text-stone-500">{'Nenhuma linha. Adicione as linhas da nota ou leia o XML.'}</p>}
      {rows.map((r, i) => {
        const auto = computedItemTotal(r)
        return (
          <div key={r.id} className="space-y-3 rounded-lg border border-stone-800 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-stone-400">{`Linha ${i + 1}`}</span>
              <button
                type="button"
                onClick={async () => {
                  if (itemRowFilled(r) && !(await confirm('Remover esta linha da nota?', { danger: true }))) return
                  onChange(rows.filter((x) => x.id !== r.id))
                }}
                className="rounded p-1 text-stone-400 transition hover:bg-stone-800 hover:text-red-400"
                title={'Remover linha'}
                aria-label={'Remover linha'}
              >
                <TrashIcon />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <ItemField label={'Código'}>
                <input value={r.product_code} onChange={(e) => setRow(r.id, { product_code: e.target.value })} className="input" />
              </ItemField>
              <ItemField label={'NCM'}>
                <input
                  inputMode="numeric"
                  value={r.ncm}
                  onChange={(e) => setRow(r.id, { ncm: digitsOnly(e.target.value, 8) })}
                  className="input font-mono"
                />
              </ItemField>
              <ItemField label={'CFOP'}>
                <input
                  inputMode="numeric"
                  value={r.cfop}
                  onChange={(e) => setRow(r.id, { cfop: digitsOnly(e.target.value, 4) })}
                  className="input font-mono"
                />
              </ItemField>
            </div>
            <ItemField label={'Descrição'}>
              <input value={r.description} onChange={(e) => setRow(r.id, { description: e.target.value })} className="input" />
            </ItemField>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <ItemField label={'Unidade'}>
                <OptionSelect
                  value={r.unit}
                  ariaLabel={'Unidade'}
                  options={unitOptions(r.unit)}
                  onChange={(v) => setRow(r.id, { unit: v })}
                />
              </ItemField>
              <ItemField label={'Quantidade'}>
                <input inputMode="decimal" value={r.quantity} onChange={(e) => setRow(r.id, { quantity: e.target.value })} className="input" />
              </ItemField>
              <ItemField label={'Valor unitário'}>
                <input inputMode="decimal" value={r.unit_price} onChange={(e) => setRow(r.id, { unit_price: e.target.value })} className="input" />
              </ItemField>
              <ItemField label={'Valor total'}>
                <input
                  inputMode="decimal"
                  value={r.total}
                  onChange={(e) => setRow(r.id, { total: e.target.value })}
                  placeholder={auto != null ? auto.toString() : undefined}
                  title={'Vazio: quantidade × valor unitário.'}
                  className="input"
                />
              </ItemField>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <ItemField label={'Destino'}>
                <OptionSelect
                  value={r.destination}
                  ariaLabel={'Destino'}
                  options={destinationOptions}
                  onChange={(v) => setRow(r.id, { destination: v })}
                />
              </ItemField>
              <ItemField label={'Material'}>
                <SuggestInput
                  value={r.material_label}
                  fetchSuggestions={fetchMaterialSuggestions}
                  // Texto novo desfaz o vínculo com o Atlas; ele é resolvido de novo ao salvar.
                  onChange={(v) => setRow(r.id, { material_label: v, material_ref_id: '' })}
                  placeholder={'Espécie ou descrição do material'}
                />
                {r.material_ref_id && <span className="mt-1 block text-xs text-stone-500">{'Vinculado ao Atlas Mineral'}</span>}
              </ItemField>
              <ItemField label={'Peso (kg)'}>
                <input
                  inputMode="decimal"
                  value={isMassUnit(r.unit) ? (itemWeightKg(r)?.toString() ?? '') : r.net_weight_kg}
                  onChange={(e) => setRow(r.id, { net_weight_kg: e.target.value })}
                  readOnly={isMassUnit(r.unit)}
                  title={isMassUnit(r.unit) ? 'Calculado pela unidade e pela quantidade.' : 'Informe o peso total da linha em quilos.'}
                  className="input"
                />
              </ItemField>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <ItemField label={'Custo de aquisição (R$)'}>
                <input
                  inputMode="decimal"
                  value={r.landed_total}
                  onChange={(e) => setRow(r.id, { landed_total: e.target.value })}
                  placeholder={(num(r.total) ?? auto)?.toString()}
                  title={'Valor da linha com frete, seguro, IPI, ICMS-ST e outras despesas, menos o desconto. Vazio: igual ao valor total.'}
                  className="input"
                />
              </ItemField>
              <ItemField label={'CST / CSOSN'}>
                <input
                  value={r.cst}
                  onChange={(e) => setRow(r.id, { cst: e.target.value.replace(/[^0-9a-zA-Z]/g, '').slice(0, 3) })}
                  className="input font-mono"
                />
              </ItemField>
              <ItemField label={'ICMS (%)'}>
                <input inputMode="decimal" value={r.icms_rate} onChange={(e) => setRow(r.id, { icms_rate: e.target.value })} className="input" />
              </ItemField>
            </div>
          </div>
        )
      })}
      {allocatable != null && allocatable > 0 && rows.some(itemRowFilled) && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-stone-900/60 px-3 py-2 text-xs text-stone-400">
          <span>{`Ratear ${formatMoney(allocatable, 'BRL')} de frete e impostos nas linhas:`}</span>
          {(['value', 'weight'] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBasis(b)}
              className={`rounded-full px-2.5 py-0.5 transition ${basis === b ? 'bg-amber-600 text-white' : 'bg-stone-800 text-stone-300 hover:bg-stone-700'}`}
            >
              {b === 'value' ? 'Pelo valor' : 'Pelo peso'}
            </button>
          ))}
          <button type="button" onClick={() => void handleAllocate()} className="btn-secondary min-h-8 px-2 py-1 text-xs">
            {'Ratear'}
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={() => onChange([...rows, newItemRow()])} className="btn-secondary inline-flex items-center gap-1.5 text-sm">
          <PlusIcon /> {'Adicionar linha'}
        </button>
        {total != null && (
          <p className="text-sm text-stone-300">
            <span className="text-stone-400">{'Total das linhas'}:</span>{' '}
            <span className="font-semibold text-amber-400">{formatMoney(total, 'BRL')}</span>
          </p>
        )}
      </div>
    </div>
  )
}

function ItemField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block w-full min-w-0">
      <span className="mb-1 block text-xs text-stone-400">{label}</span>
      {children}
    </label>
  )
}

/** Tabela das linhas na página do documento (somente leitura). Colunas sem nenhum dado são omitidas. */
export function DocumentItemsTable({ items, money }: { items: DocumentItem[]; money: (value: number) => string }) {
  const { visible, hasMore, expanded, toggle } = useRowLimit(items)
  if (items.length === 0) return null
  const total = itemsSum(items)
  const qty = (n: number | null) => (n == null ? '—' : n.toLocaleString('pt-BR', { maximumFractionDigits: 4 }))
  const showCode = items.some((i) => i.product_code)
  // NCM e CFOP dividem uma coluna (um sobre o outro) para a tabela caber na página.
  const showFiscal = items.some((i) => i.ncm || i.cfop || i.cst)
  // Custo de aquisição só aparece quando difere do valor da linha (há frete, impostos ou desconto).
  const showLanded = items.some((i) => i.landed_total != null && i.landed_total !== i.total)
  // Material e destino também dividem uma coluna; o peso em kg só aparece se alguma linha o tem.
  const showMaterial = items.some((i) => i.material_label || i.destination)
  const showWeight = items.some((i) => i.net_weight_kg != null)
  // Colunas antes do total: descrição, unidade, quantidade, valor unitário e as opcionais.
  const leadingCols = 4 + Number(showCode) + Number(showFiscal) + Number(showMaterial) + Number(showWeight) + Number(showLanded)
  const mono = `${TD} font-mono text-xs text-stone-400`
  return (
    <div className="mt-4">
      <h3 className="mb-2 text-xs font-medium text-stone-400">{'Produtos da nota'}</h3>
      <div className={TABLE_WRAP}>
        <table className="w-full text-sm">
          <thead>
            <tr className={THEAD_ROW}>
              {showCode && <th className={TH}>{'Código'}</th>}
              <th className={TH}>{'Descrição'}</th>
              {showFiscal && <th className={TH}>{'NCM'} / {'CFOP'}</th>}
              {showMaterial && <th className={TH}>{'Material'} / {'Destino'}</th>}
              <th className={TH}>{'Unidade'}</th>
              <th className={`${TH} text-right`}>{'Quantidade'}</th>
              {showWeight && <th className={`${TH} text-right`}>{'Peso (kg)'}</th>}
              <th className={`${TH} text-right`}>{'Valor unitário'}</th>
              {showLanded && <th className={`${TH} text-right`}>{'Custo de aquisição'}</th>}
              <th className={`${TH} text-right`}>{'Valor total'}</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((i) => (
              <tr key={i.id} className={TBODY_ROW}>
                {showCode && <td className={mono}>{i.product_code ?? '—'}</td>}
                <td className={`${TD} min-w-32 font-medium text-stone-100`}>{i.description ?? '—'}</td>
                {showFiscal && (
                  <td className={mono}>
                    <span className="block text-stone-300">{i.ncm ?? '—'}</span>
                    <span className="block">{i.cfop ?? '—'}</span>
                    {(i.cst || i.icms_rate != null) && (
                      <span className="block">
                        {i.cst ? `CST ${i.cst}` : ''}
                        {i.cst && i.icms_rate != null ? ' · ' : ''}
                        {i.icms_rate != null ? `ICMS ${i.icms_rate.toLocaleString('pt-BR')}%` : ''}
                      </span>
                    )}
                  </td>
                )}
                {showMaterial && (
                  <td className={TD}>
                    <span className="block text-stone-300">{i.material_label ?? '—'}</span>
                    <span className="block text-xs text-stone-500">{i.destination ? DESTINATION_NAMES[i.destination] : '—'}</span>
                  </td>
                )}
                <td className={TD}>{i.unit ? <span className={UNIT_CHIP}>{i.unit}</span> : <span className="text-stone-600">—</span>}</td>
                <td className={`${TD} text-right text-stone-300 tabular-nums`}>{qty(i.quantity)}</td>
                {showWeight && <td className={`${TD} text-right text-stone-300 tabular-nums`}>{qty(i.net_weight_kg)}</td>}
                <td className={`${TD} text-right whitespace-nowrap text-stone-300 tabular-nums`}>{i.unit_price != null ? money(i.unit_price) : '—'}</td>
                {showLanded && (
                  <td className={`${TD} text-right whitespace-nowrap text-stone-300 tabular-nums`}>{money(i.landed_total ?? i.total ?? 0)}</td>
                )}
                <td className={`${TD} text-right font-semibold whitespace-nowrap text-stone-100 tabular-nums`}>{i.total != null ? money(i.total) : '—'}</td>
              </tr>
            ))}
            {hasMore && <TableMoreRow colSpan={leadingCols + 1} total={items.length} expanded={expanded} onToggle={toggle} />}
          </tbody>
          {total != null && items.length > 1 && (
            <tfoot>
              <tr className={TFOOT_ROW}>
                <td colSpan={leadingCols} className={`${TD} text-right text-xs font-medium text-stone-400`}>
                  {'Total das linhas'}
                </td>
                <td className={`${TD} text-right font-semibold whitespace-nowrap text-amber-400 tabular-nums`}>{money(total)}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  )
}
