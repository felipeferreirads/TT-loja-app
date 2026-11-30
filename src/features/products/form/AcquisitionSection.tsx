import { useCallback, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { TruckIcon } from '../../../components/icons'
import { OptionSelect } from '../../../components/OptionSelect'
import { useToast } from '../../../components/ToastProvider'
import { formatMoney } from '../../../lib/format'
import { FISCAL_LINES_KEY, fetchFiscalLines } from '../../fiscalStock/api'
import { lineOptionLabel, unitCostFromLine } from '../../fiscalStock/fiscalStock'
import { fetchSuppliersWithStorefronts, storefrontLabel, SUPPLIERS_WITH_STOREFRONTS_KEY } from '../../suppliers/api'
import { SupplierPicker } from '../../suppliers/SupplierPicker'
import type { PartyRef, ProvenanceDraft } from '../provenance'
import { Field, Labeled, Section } from './Field'
import { ProvenanceEditor } from './ProvenanceEditor'
import type { Draft } from './draft'

/**
 * Aquisição e procedência (0036/0041) — fornecedor (cadastrado, com a loja de
 * onde veio, ou texto livre), código do fornecedor, data de aquisição e
 * cadeia de ex-donos, como na área privada do item no catálogo pessoal. A
 * lista de ex-donos é gravada no "Salvar" do produto (ver ProductPage).
 */
export function AcquisitionSection({
  draft,
  setMany,
  provenance,
  onProvenanceChange,
}: {
  draft: Draft
  setMany: (values: Draft) => void
  provenance: ProvenanceDraft[]
  onProvenanceChange: (rows: ProvenanceDraft[]) => void
}) {
  const { data: suppliers = [] } = useQuery({ queryKey: SUPPLIERS_WITH_STOREFRONTS_KEY, queryFn: fetchSuppliersWithStorefronts })

  // Linha da nota de origem (0044): de onde veio o material; dá o custo por kg para o custo do produto.
  const toast = useToast()
  const { data: lines = [] } = useQuery({ queryKey: FISCAL_LINES_KEY, queryFn: fetchFiscalLines })
  const sourceLine = lines.find((l) => l.item_id === draft.source_item_id)
  const numOrNull = (s: string | undefined) => (s && s.trim() !== '' && Number.isFinite(Number(s)) ? Number(s) : null)
  const lineUnitCost = sourceLine ? unitCostFromLine(sourceLine.cost_per_kg, numOrNull(draft.weight_g), numOrNull(draft.weight_ct)) : null
  /**
   * Escolher a linha de origem preenche, só nos campos VAZIOS do produto, o que a nota já informa:
   * NCM, tipo fiscal (revenda), fornecedor, código do fornecedor e data de aquisição.
   */
  const pickSource = (v: string) => {
    const line = lines.find((l) => l.item_id === v)
    const fills: Draft = { source_item_id: v }
    const filled: string[] = []
    if (line) {
      const isEmpty = (key: string) => !(draft[key] ?? '').trim()
      const fill = (key: string, value: string | null | undefined, label: string) => {
        if (value && isEmpty(key)) {
          fills[key] = value
          filled.push(label)
        }
      }
      fill('ncm', line.ncm, 'NCM')
      fill('fiscal_type', 'resale', 'tipo fiscal')
      if (line.supplier_id && isEmpty('supplier_id') && isEmpty('supplier_text')) {
        fills.supplier_id = line.supplier_id
        fills.supplier_storefront_id = isEmpty('supplier_storefront_id') ? (line.supplier_storefront_id ?? '') : draft.supplier_storefront_id
        filled.push('fornecedor')
      }
      fill('supplier_code', line.product_code, 'código do fornecedor')
      fill('acquisition_date', line.event_date, 'data de aquisição')
    }
    setMany(fills)
    if (filled.length > 0) toast.success(`Preenchido a partir da nota: ${filled.join(', ')}.`)
  }
  const sourceOptions = [
    { value: '', label: 'Sem origem informada' },
    ...lines.map((l) => ({ value: l.item_id, label: lineOptionLabel(l) })),
    // Origem gravada que já não é uma linha de revenda disponível: continua visível, não é descartada.
    ...(draft.source_item_id && !sourceLine ? [{ value: draft.source_item_id, label: 'Linha da nota (indisponível)' }] : []),
  ]

  const parties: PartyRef[] = useMemo(() => suppliers.map((s) => ({ id: s.id, name: s.name, aliases: s.aliases ?? [] })), [suppliers])
  const nameSuggestions = useCallback(
    async (q: string) => {
      const needle = q.trim().toLocaleLowerCase('pt-BR')
      return parties
        .flatMap((p) => [p.name, ...p.aliases])
        .filter((n) => !needle || n.toLocaleLowerCase('pt-BR').includes(needle))
        .slice(0, 20)
    },
    [parties],
  )

  // Fim da cadeia de ex-donos: quem vendeu para você (só lembrete, não grava nada).
  const supplier = suppliers.find((s) => s.id === draft.supplier_id)
  const storefront = supplier?.storefronts.find((f) => f.id === draft.supplier_storefront_id)
  const endNote = supplier ? (storefront ? `${supplier.name} (${storefrontLabel(storefront)})` : supplier.name) : draft.supplier_text?.trim() || null

  return (
    <Section title="Aquisição e procedência" icon={<TruckIcon />}>
      <Labeled label="Fornecedor">
        <div className="mt-1">
          <SupplierPicker
            allowText
            value={{
              supplierId: draft.supplier_id || null,
              storefrontId: draft.supplier_storefront_id || null,
              text: draft.supplier_text ?? '',
            }}
            onChange={(v) =>
              setMany({
                supplier_id: v.supplierId ?? '',
                supplier_storefront_id: v.storefrontId ?? '',
                supplier_text: v.text,
              })
            }
          />
        </div>
      </Labeled>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Código do fornecedor" value={draft.supplier_code} onChange={(v) => setMany({ supplier_code: v })} />
        <Field label="Data de aquisição" value={draft.acquisition_date} onChange={(v) => setMany({ acquisition_date: v })} type="date" />
      </div>

      <Labeled label="Linha da nota de origem">
        <div className="mt-1">
          <OptionSelect
            value={draft.source_item_id}
            ariaLabel="Linha da nota de origem"
            options={sourceOptions}
            onChange={pickSource}
          />
        </div>
        <p className="mt-1 text-xs text-stone-500">
          Nota de entrada de onde veio o material. Alimenta o saldo por linha no Estoque fiscal e vincula o produto ao documento.
        </p>
        {sourceLine && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-stone-400">
            {sourceLine.cost_per_kg != null && <span>Custo da linha: {formatMoney(sourceLine.cost_per_kg)}/kg.</span>}
            {lineUnitCost != null ? (
              <button type="button" onClick={() => setMany({ cost_price: String(lineUnitCost) })} className="btn-secondary min-h-8 px-2 py-1 text-xs">
                Usar {formatMoney(lineUnitCost)} como custo
              </button>
            ) : (
              <span>Informe o peso do produto para calcular o custo pela linha.</span>
            )}
          </div>
        )}
      </Labeled>

      <Labeled label="Ex-donos">
        <div className="mt-1">
          <ProvenanceEditor
            value={provenance}
            onChange={onProvenanceChange}
            nameSuggestions={nameSuggestions}
            parties={parties}
            endNote={endNote}
          />
        </div>
      </Labeled>
    </Section>
  )
}
