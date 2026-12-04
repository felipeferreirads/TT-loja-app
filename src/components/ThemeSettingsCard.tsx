import type { ReactNode } from 'react'
import { MoonIcon, SunIcon } from './icons'
import { OptionGroup } from './SettingsUi'

export type ThemeBackgroundMode = 'full' | 'neutral' | 'warm'

export interface ThemeSettingsLabels {
  title: ReactNode
  description: ReactNode
  /** Títulos das linhas do card. */
  modeTitle: ReactNode
  backgroundTitle: ReactNode
  familyTitle: ReactNode
  full: string
  neutral: string
  warm: string
  dark: string
  light: string
  /** Opção "seguir o sistema" dentro da escolha de modo (rótulo curto). */
  system: string
  /** Explicação exibida abaixo do modo enquanto "Sistema" está escolhido. */
  followSystemDescription: ReactNode
}

export interface ThemeSettingsFamily {
  key: string
  label: string
  /** Cores do mostruário da família, já na variante (clara/escura) exibida. */
  swatch: { surface: string; accent: string }
}

/** Linha do card: título curto à esquerda (em cima no celular) e o controle. */
function Row({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:gap-4">
      <p className="text-xs font-medium text-stone-400 sm:w-16 sm:shrink-0 sm:pt-2">{title}</p>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

/**
 * Card de tema das Configurações: modo (sistema/escuro/claro), fundo
 * (do tema/neutro/quente) e a grade de famílias de cor. Não sabe de onde vêm
 * os temas nem onde são gravados — o catálogo grava em `user_settings`, a loja
 * só no `localStorage` —, só desenha e devolve as escolhas por callback. O
 * fundo quente só existe no modo claro. "Sistema" é a preferência
 * `followSystem`; escolher Escuro ou Claro a desliga.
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
  const backgrounds: { value: ThemeBackgroundMode; label: ReactNode }[] = [
    { value: 'full', label: labels.full },
    { value: 'neutral', label: labels.neutral },
    // Sem "quente" no Escuro: o creme/areia não tem equivalente lá.
    ...(mode === 'light' ? [{ value: 'warm' as const, label: labels.warm }] : []),
  ]
  const modeChoice: 'system' | 'dark' | 'light' = followSystem ? 'system' : mode
  const modes: { value: 'system' | 'dark' | 'light'; label: ReactNode }[] = [
    { value: 'system', label: labels.system },
    {
      value: 'dark',
      label: (
        <span className="inline-flex items-center gap-1.5">
          <MoonIcon /> {labels.dark}
        </span>
      ),
    },
    {
      value: 'light',
      label: (
        <span className="inline-flex items-center gap-1.5">
          <SunIcon /> {labels.light}
        </span>
      ),
    },
  ]

  return (
    <div className="rounded-xl border border-stone-800 bg-stone-900/80 px-4 py-3.5">
      <p className="text-sm font-semibold text-stone-100">{labels.title}</p>
      <p className="mt-1 text-xs leading-relaxed text-stone-500">{labels.description}</p>

      <div className="mt-3 space-y-3">
        <Row title={labels.modeTitle}>
          <OptionGroup
            value={modeChoice}
            separatorAfter="system"
            onChange={(next) => {
              if (next === 'system') {
                onFollowSystemChange(true)
                return
              }
              if (followSystem) onFollowSystemChange(false)
              onModeChange(next)
            }}
            options={modes}
          />
          {followSystem && <p className="mt-1.5 text-xs leading-relaxed text-stone-500">{labels.followSystemDescription}</p>}
        </Row>

        <Row title={labels.backgroundTitle}>
          <OptionGroup value={backgroundMode} onChange={onBackgroundModeChange} options={backgrounds} />
        </Row>

        <Row title={labels.familyTitle}>
          <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
            {families.map((family) => {
              const active = family.key === activeFamily
              return (
                <button
                  key={family.key}
                  type="button"
                  onClick={() => onFamilyChange(family.key)}
                  aria-pressed={active}
                  className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] transition-colors ${
                    active
                      ? 'bg-amber-600/15 font-medium text-amber-400 ring-1 ring-amber-600/40'
                      : 'bg-transparent text-stone-300 hover:bg-stone-800'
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
        </Row>
      </div>
    </div>
  )
}
