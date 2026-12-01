// Primitivas visuais compartilhadas pelas abas de Configurações. Antes cada
// bloco repetia a mesma marcação de card/checkbox/grade de botões inline no
// SettingsDialog; centralizar aqui é o que mantém as seis abas coerentes entre
// si — e o que garante que toda opção tenha a descrição VISÍVEL, não escondida
// num `title=` que o celular nunca mostra.

import type { ReactNode } from 'react'

/** Card padrão: rótulo, descrição opcional, um controle à direita do título e o conteúdo abaixo. */
export function SettingCard({
  label,
  description,
  action,
  children,
}: {
  label: ReactNode
  description?: ReactNode
  action?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="rounded-xl border border-stone-800 bg-stone-900/80 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-stone-100">{label}</p>
          {description && <p className="mt-1 text-xs leading-relaxed text-stone-500">{description}</p>}
        </div>
        {action}
      </div>
      {children && <div className="mt-3">{children}</div>}
    </div>
  )
}

/** Trilho + bolinha do toggle — puramente visual, o clique é tratado pelo elemento pai. */
export function ToggleTrack({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
        checked ? 'bg-amber-600' : 'bg-stone-700'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </span>
  )
}

/** Preferência booleana com rótulo e descrição — o card inteiro é a área de clique. */
export function CheckboxCard({
  checked,
  onChange,
  label,
  description,
  compact = false,
  disabled = false,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: ReactNode
  description?: ReactNode
  /** Variante aninhada (sub-opção de um toggle já ligado): borda mais discreta. */
  compact?: boolean
  /** Opção que depende de outra desligada: esmaecida e sem resposta ao clique/teclado. */
  disabled?: boolean
}) {
  return (
    <div
      role="switch"
      aria-checked={checked}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : 0}
      onClick={() => !disabled && onChange(!checked)}
      onKeyDown={(e) => {
        if (!disabled && (e.key === ' ' || e.key === 'Enter')) {
          e.preventDefault()
          onChange(!checked)
        }
      }}
      className={`flex items-start justify-between gap-3 border border-stone-800 text-sm ${
        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
      } ${
        compact ? 'rounded-lg bg-stone-900/60 px-4 py-3' : 'rounded-xl bg-stone-900/80 p-4'
      }`}
    >
      <span className="min-w-0">
        <span className="font-semibold text-stone-100">{label}</span>
        {description && <span className="mt-1 block text-xs leading-relaxed text-stone-500">{description}</span>}
      </span>
      <ToggleTrack checked={checked} />
    </div>
  )
}

/** Selo de estado (ligado/desligado, bloqueado/desbloqueado). */
export function StatusPill({ tone, children }: { tone: 'on' | 'off' | 'warn'; children: ReactNode }) {
  const tones = {
    on: 'bg-emerald-950/50 text-emerald-400 ring-emerald-800/60',
    off: 'bg-stone-800 text-stone-400 ring-stone-700',
    warn: 'bg-amber-950/50 text-amber-400 ring-amber-800/60',
  }
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${tones[tone]}`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {children}
    </span>
  )
}

/**
 * Card de segurança: ícone em destaque, título, descrição e um controle à
 * direita; o conteúdo vai abaixo, separado por um filete.
 */
export function SecurityCard({
  icon,
  title,
  description,
  aside,
  children,
}: {
  icon: ReactNode
  title: ReactNode
  description?: ReactNode
  aside?: ReactNode
  children?: ReactNode
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-stone-800 bg-stone-900/80">
      <div className="flex items-start gap-3 p-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-600/15 text-xl text-amber-500">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <h3 className="text-sm font-semibold text-stone-100">{title}</h3>
            {aside}
          </div>
          {description && <p className="mt-1 text-xs leading-relaxed text-stone-500">{description}</p>}
        </div>
      </div>
      {children && <div className="space-y-3 border-t border-stone-800 p-4">{children}</div>}
    </section>
  )
}

/** Grade de botões mutuamente exclusivos (o padrão de escolha do diálogo). */
export function OptionGroup<T extends string | boolean>({
  options,
  value,
  onChange,
  columns = 2,
}: {
  options: { value: T; label: ReactNode }[]
  value: T
  onChange: (value: T) => void
  columns?: 2 | 3 | 4
}) {
  return (
    <div className={`grid gap-2 ${columns === 4 ? 'grid-cols-4' : columns === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          className={`rounded-lg px-3 py-2 text-sm transition ${
            value === option.value
              ? 'bg-amber-600 text-white'
              : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

/** Barra de progresso com legenda — usada pelo download da coleção e o da biblioteca. */
export function ProgressBar({ done, total, label }: { done: number; total: number; label: ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-stone-300">{label}</p>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-700">
        <div
          className="h-full rounded-full bg-amber-600 transition-all"
          style={{ width: total > 0 ? `${Math.round((done / total) * 100)}%` : '5%' }}
        />
      </div>
    </div>
  )
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB']
  let value = bytes
  let unitIndex = -1
  do {
    value /= 1024
    unitIndex++
  } while (value >= 1024 && unitIndex < units.length - 1)
  return `${value.toFixed(1)} ${units[unitIndex]}`
}
