import type { ComponentType, SVGProps } from 'react'

export interface SettingsTabItem<T extends string> {
  value: T
  label: string
  Icon: ComponentType<SVGProps<SVGSVGElement>>
}

/**
 * Barra de abas de Configurações: um chip por aba, quebrando de linha quando
 * não cabe. Compartilhada com a loja; cada app passa as abas já com o rótulo
 * traduzido e o espaçamento do contêiner (`className`).
 */
export function SettingsTabBar<T extends string>({
  tabs,
  value,
  onChange,
  className = '',
}: {
  tabs: SettingsTabItem<T>[]
  value: T
  onChange: (value: T) => void
  className?: string
}) {
  return (
    <div className={`flex flex-wrap gap-1.5 ${className}`}>
      {tabs.map(({ value: tab, label, Icon }) => (
        <button
          key={tab}
          type="button"
          onClick={() => onChange(tab)}
          aria-pressed={value === tab}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition ${
            value === tab
              ? 'bg-amber-600 text-white'
              : 'bg-stone-800 text-stone-400 hover:bg-stone-700 hover:text-stone-200'
          }`}
        >
          <Icon /> {label}
        </button>
      ))}
    </div>
  )
}
