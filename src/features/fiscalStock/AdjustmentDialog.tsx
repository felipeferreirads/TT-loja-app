import { useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { NumberInput } from '../../components/NumberInput'
import { OptionSelect } from '../../components/OptionSelect'
import { SuggestInput } from '../../components/SuggestInput'
import { searchMineralNames } from '../../lib/mineralReference'
import { ADJUSTMENT_REASONS, ADJUSTMENT_REASON_LABELS, type AdjustmentReason } from './fiscalStock'
import type { StockAdjustmentInput } from './api'

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const fetchMaterialSuggestions = (q: string) => searchMineralNames(q)

/** Baixa de peso que não é venda: perda, quebra, amostra, doação, uso próprio, transferência ou beneficiamento. */
export function AdjustmentDialog({
  initialMaterial,
  onSave,
  onClose,
}: {
  initialMaterial?: string
  onSave: (input: StockAdjustmentInput) => Promise<void>
  onClose: () => void
}) {
  const [date, setDate] = useState(today())
  const [material, setMaterial] = useState(initialMaterial ?? '')
  const [kg, setKg] = useState('')
  const [reason, setReason] = useState<AdjustmentReason>('breakage')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const weight = Number(kg.replace(',', '.'))
    if (!material.trim()) return setError('Informe o material.')
    if (!(weight > 0)) return setError('Informe um peso maior que zero.')
    setBusy(true)
    setError(null)
    try {
      await onSave({ adjustment_date: date, material_label: material, weight_kg: weight, reason, notes: notes.trim() || null })
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setBusy(false)
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <form onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()} className="w-full max-w-md space-y-4 rounded-xl bg-stone-900 p-5">
        <h2 className="text-lg font-bold text-stone-100">Registrar baixa</h2>
        <p className="text-xs text-stone-500">
          Baixa de peso que não é venda. O peso sai do saldo do material sem alterar o estoque dos produtos.
        </p>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-sm text-stone-300">Data</span>
            <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="input mt-1" />
          </label>
          <label className="block">
            <span className="text-sm text-stone-300">Peso (kg)</span>
            <NumberInput required min={0} step="0.001" value={kg} onChange={(e) => setKg(e.target.value)} className="input mt-1" />
          </label>
        </div>

        <label className="block">
          <span className="text-sm text-stone-300">Material</span>
          <div className="mt-1">
            <SuggestInput
              value={material}
              onChange={setMaterial}
              fetchSuggestions={fetchMaterialSuggestions}
              placeholder="Espécie ou descrição do material"
            />
          </div>
        </label>

        <div>
          <span className="text-sm text-stone-300">Motivo</span>
          <div className="mt-1">
            <OptionSelect
              value={reason}
              ariaLabel="Motivo"
              options={ADJUSTMENT_REASONS.map((r) => ({ value: r, label: ADJUSTMENT_REASON_LABELS[r] }))}
              onChange={(v) => setReason(v as AdjustmentReason)}
            />
          </div>
        </div>

        <label className="block">
          <span className="text-sm text-stone-300">Observação</span>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opcional" className="input mt-1" />
        </label>

        {error && <p className="text-sm text-red-400">{error}</p>}

        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="btn-secondary flex-1">
            Cancelar
          </button>
          <button type="submit" disabled={busy} className="btn-primary flex-1">
            {busy ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  )
}
