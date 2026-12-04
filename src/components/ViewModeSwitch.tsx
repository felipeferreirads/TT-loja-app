import { useState } from 'react'
import type { ComponentType } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDownIcon } from './icons'
import type { IconProps } from './icons'
import { usePortalDropdown } from './usePortalDropdown'

export interface ViewModeOption<T extends string> {
  value: T
  icon: ComponentType<IconProps>
  label: string
}

interface Props<T extends string> {
  modes: readonly ViewModeOption<T>[]
  value: T
  onChange: (value: T) => void
  /** Rótulo do grupo para leitores de tela. */
  label?: string
  className?: string
  /**
   * No celular (abaixo de `sm`) e em aparelho de toque de qualquer largura
   * (tablet, `<html data-touch-ui>`), mostra só um botão com o ícone do modo
   * atual; ao tocar, as opções (só ícones) abrem em uma lista logo abaixo. No
   * desktop com mouse continua o seletor em segmentos. Sem esta prop, o seletor
   * em segmentos aparece em qualquer largura.
   */
  collapsibleOnMobile?: boolean
  /** Recolhe em qualquer largura: só o botão do modo atual, com a lista ao tocar. */
  collapsible?: boolean
}

/**
 * Seletor de visualização (lista + tamanhos de grade) em segmentos: um botão
 * de ícone por modo, o ativo em âmbar. Componente único dos dois apps (o
 * arquivo é idêntico). Mesma altura dos demais controles da barra (`h-8` no
 * celular, `sm:h-7` no desktop).
 */
export function ViewModeSwitch<T extends string>({ modes, value, onChange, label, className = '', collapsibleOnMobile = false, collapsible = false }: Props<T>) {
  if (collapsible) {
    return <CollapsedViewModeSwitch modes={modes} value={value} onChange={onChange} label={label} className={className} always />
  }
  const segmented = (
    <div
      role="group"
      aria-label={label}
      className={`${collapsibleOnMobile ? 'hidden sm:inline-flex [html[data-touch-ui]_&]:hidden' : 'inline-flex'} h-8 shrink-0 items-center gap-0.5 rounded-full bg-stone-800 p-0.5 sm:h-7 ${className}`}
    >
      {modes.map((m) => {
        const active = value === m.value
        return (
          <button
            key={m.value}
            type="button"
            onClick={() => onChange(m.value)}
            title={m.label}
            aria-label={m.label}
            aria-pressed={active}
            className={`inline-flex h-full items-center rounded-full px-2.5 text-sm transition ${
              active ? 'bg-amber-600 text-white' : 'text-stone-400 hover:bg-stone-700 hover:text-stone-200'
            }`}
          >
            <m.icon />
          </button>
        )
      })}
    </div>
  )
  if (!collapsibleOnMobile) return segmented
  return (
    <>
      {segmented}
      <CollapsedViewModeSwitch modes={modes} value={value} onChange={onChange} label={label} className={className} />
    </>
  )
}

/** Versão recolhida (celular, tablet ou `collapsible`): botão com o modo atual + lista de ícones em portal. */
function CollapsedViewModeSwitch<T extends string>({ modes, value, onChange, label, className, always = false }: Omit<Props<T>, 'collapsibleOnMobile' | 'collapsible'> & { always?: boolean }) {
  const [open, setOpen] = useState(false)
  const { boxRef, menuRef, menuRect } = usePortalDropdown(open, () => setOpen(false))
  const current = modes.find((m) => m.value === value) ?? modes[0]
  if (!current) return null
  const triggerLabel = label ? `${label}: ${current.label}` : current.label
  return (
    <div ref={boxRef} className={`relative shrink-0 ${always ? '' : 'sm:hidden [html[data-touch-ui]_&]:block'} ${className ?? ''}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title={triggerLabel}
        aria-label={triggerLabel}
        aria-haspopup="true"
        aria-expanded={open}
        className={`inline-flex h-8 items-center gap-1 rounded-full bg-stone-800 pr-2 pl-2.5 text-sm transition sm:h-7 ${
          open ? 'text-amber-400' : 'text-stone-200 hover:bg-stone-700'
        }`}
      >
        <current.icon />
        <ChevronDownIcon className={`shrink-0 text-xs text-stone-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="group"
            aria-label={label}
            style={menuRect ? { top: menuRect.top, left: menuRect.left, minWidth: menuRect.width } : { visibility: 'hidden' }}
            className="fixed z-[70] flex flex-col gap-0.5 rounded-2xl border border-stone-700 bg-stone-900 p-1 shadow-xl shadow-black/40"
          >
            {modes.map((m) => {
              const active = value === m.value
              return (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => {
                    onChange(m.value)
                    setOpen(false)
                  }}
                  title={m.label}
                  aria-label={m.label}
                  aria-pressed={active}
                  className={`inline-flex h-10 w-full min-w-11 items-center justify-center rounded-full px-3 text-base transition ${
                    active ? 'bg-amber-600 text-white' : 'text-stone-400 hover:bg-stone-800 hover:text-stone-200'
                  }`}
                >
                  <m.icon />
                </button>
              )
            })}
          </div>,
          document.body,
        )}
    </div>
  )
}
