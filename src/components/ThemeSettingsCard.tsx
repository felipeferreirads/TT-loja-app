import type { ReactNode } from 'react'
import { MoonIcon, SunIcon } from './icons'
import { CheckboxCard } from './SettingsUi'

export type ThemeBackgroundMode = 'full' | 'neutral' | 'warm'

export interface ThemeSettingsLabels {
  title: ReactNode
  description: ReactNode
  full: string
  neutral: string
  warm: string
  dark: string
  light: string
  followSystem: ReactNode
  followSystemDescription: ReactNode
}

export interface ThemeSettingsFamily {
  key: string
  label: string
  /** Cores do mostruário da família, já na variante (clara/escura) exibida. */
  swatch: { surface: string; accent: string }
}

/**
 * Card de tema das Configurações: fundo (completo/neutro/quente), modo
 * claro/escuro, "seguir o sistema" e a grade de famílias de cor. Não sabe de
 * onde vêm os temas nem onde são gravados — o catálogo grava em
 * `user_settings`, a loja só no `localStorage` —, só desenha e devolve as
 * escolhas por callback. O fundo quente só existe no modo claro.
 */
export function ThemeSettingsCard({
  labels,
  mode,
  onModeChange,
  followSystem,
  onFollowSystemChange,
  backgroundMode,
  onBackgroundModeChange,
  families,
  activeFamily,
  onFamilyChange,
}: {
  labels: ThemeSettingsLabels
  mode: 'dark' | 'light'
  onModeChange: (mode: 'dark' | 'light') => void
  followSystem: boolean
  onFollowSystemChange: (on: boolean) => void
  backgroundMode: ThemeBackgroundMode
  onBackgroundModeChange: (mode: ThemeBackgroundMode) => void
  families: ThemeSettingsFamily[]
  activeFamily: string
  onFamilyChange: (key: string) => void
}) {
  const backgrounds: [ThemeBackgroundMode, string][] = [
    ['full', labels.full],
    ['neutral', labels.neutral],
    // Sem "quente" no Escuro: o creme/areia não tem equivalente lá.
    ...(mode === 'light' ? ([['warm', labels.warm]] as [ThemeBackgroundMode, string][]) : []),
  ]
  const modes: ['dark' | 'light', string, ReactNode][] = [
    ['dark', labels.dark, <MoonIcon key="m" />],
    ['light', labels.light, <SunIcon key="s" />],
  ]

  return (
    <div className="rounded-xl border border-stone-800 bg-stone-900/80 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-stone-100">{labels.title}</p>
          <p className="text-xs leading-relaxed text-stone-500">{labels.description}</p>
        </div>
        <div className="inline-flex shrink-0 rounded-full bg-stone-950/70 p-0.5 ring-1 ring-stone-800">
          {backgrounds.map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => onBackgroundModeChange(value)}
              aria-pressed={backgroundMode === value}
              className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                backgroundMode === value ? 'bg-amber-600 text-white' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-3 flex justify-center gap-1 rounded-full bg-stone-950/70 p-1">
        {modes.map(([m, label, icon]) => (
          <button
            key={m}
            type="button"
            onClick={() => onModeChange(m)}
            disabled={followSystem}
            aria-pressed={mode === m}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-sm transition disabled:cursor-not-allowed ${
              mode === m ? 'bg-amber-600 text-white' : 'text-stone-400 hover:text-stone-200'
            } ${followSystem && mode !== m ? 'opacity-50' : ''}`}
          >
            {icon} {label}
          </button>
        ))}
      </div>

      <div className="mb-3">
        <CheckboxCard
          compact
          checked={followSystem}
          onChange={onFollowSystemChange}
          label={labels.followSystem}
          description={labels.followSystemDescription}
        />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {families.map((family) => {
          const active = family.key === activeFamily
          return (
            <button
              key={family.key}
              type="button"
              onClick={() => onFamilyChange(family.key)}
              aria-pressed={active}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition ${
                active ? 'bg-amber-600 text-white' : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              <span
                className="h-4 w-4 shrink-0 overflow-hidden rounded-full ring-1 ring-white/20"
                style={{
                  background: `linear-gradient(135deg, ${family.swatch.accent} 50%, ${family.swatch.surface} 50%)`,
                }}
              />
              <span className="truncate">{family.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
