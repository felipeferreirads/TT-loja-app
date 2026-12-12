import type { ReactNode } from 'react'
import { CheckboxMark } from './Checkbox'
import { GridDenseIcon, GridLargeIcon, GridViewIcon, ListViewIcon } from './icons'
import { SortPill, type SortPillOption } from './SortPill'
import { ViewModeSwitch } from './ViewModeSwitch'

// Peças comuns das listas de escolha e das telas com lista/grade (Documentos,
// Fornecedores). Mesmo desenho dos seletores do catálogo pessoal
// (`features/specimens/SpecimenPicker.tsx`), só em português.

export type PickerView = 'list' | 'grid-sm' | 'grid-md' | 'grid-lg'
export const PICKER_VIEWS: readonly PickerView[] = ['list', 'grid-sm', 'grid-md', 'grid-lg']

const VIEW_MODES = [
  { value: 'list', icon: ListViewIcon, label: 'Lista' },
  { value: 'grid-sm', icon: GridDenseIcon, label: 'Grade densa' },
  { value: 'grid-md', icon: GridViewIcon, label: 'Grade média' },
  { value: 'grid-lg', icon: GridLargeIcon, label: 'Grade grande' },
] as const

/** Grade de cartões de texto (documentos, fornecedores). */
export const CARD_GRID_CLASS: Record<Exclude<PickerView, 'list'>, string> = {
  'grid-sm': 'grid grid-cols-2 gap-2 sm:grid-cols-4',
  'grid-md': 'grid grid-cols-2 gap-3 sm:grid-cols-3',
  'grid-lg': 'grid grid-cols-1 gap-3 sm:grid-cols-2',
}

export const CARD_CLASS =
  'flex min-w-0 flex-col gap-1 rounded-xl border border-stone-800 bg-stone-900 p-3 text-left text-sm transition hover:border-amber-700/60 hover:bg-stone-800'

export function PickerViewSwitch({
  view,
  onChange,
  collapsibleOnMobile,
}: {
  view: PickerView
  onChange: (view: PickerView) => void
  collapsibleOnMobile?: boolean
}) {
  return (
    <ViewModeSwitch
      modes={VIEW_MODES}
      value={view}
      onChange={onChange}
      label="Visualização"
      collapsibleOnMobile={collapsibleOnMobile}
    />
  )
}

/** Barra dos seletores: ordenação à esquerda, visualização (quando houver) à direita. */
export function PickerControls({
  options,
  field,
  dir,
  onChangeField,
  onToggleDir,
  view,
  onChangeView,
}: {
  options: SortPillOption[]
  field: string
  dir: 'asc' | 'desc'
  onChangeField: (field: string) => void
  onToggleDir: () => void
  view?: PickerView
  onChangeView?: (view: PickerView) => void
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <SortPill
        options={options}
        value={field}
        dir={dir}
        onChangeField={onChangeField}
        onToggleDir={onToggleDir}
        sortByLabel="Ordenar por"
        dirTitle={(text) => `Ordem: ${text} (clique para inverter)`}
        dirAriaLabel={(text) => `Inverter ordem. Atual: ${text}`}
      />
      {view && onChangeView && <PickerViewSwitch view={view} onChange={onChangeView} />}
    </div>
  )
}

/** "Selecionar todos", com o estado parcial (traço). */
export function SelectAllRow({
  all,
  some,
  onToggle,
  children,
}: {
  all: boolean
  some: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={all ? true : some ? 'mixed' : false}
      onClick={onToggle}
      className="mb-1 flex min-h-10 w-full items-center gap-3 rounded border-b border-stone-800 px-2 text-left text-sm font-semibold text-stone-200 hover:bg-stone-800"
    >
      {!all && some ? (
        <span aria-hidden="true" className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-amber-600 bg-amber-600">
          <span className="h-0.5 w-2.5 rounded bg-white" />
        </span>
      ) : (
        <CheckboxMark checked={all} />
      )}
      {children}
    </button>
  )
}
