// Editor de texto com negrito/itálico simples (markdown: **negrito**, *itálico*,
// ***os dois***) e listas (`- item`; Enter continua, Enter em item vazio sai).
// Compartilhado com a loja (scripts/shared-ui.mjs): rótulos só por props.
// O texto guardado continua sendo markdown puro — ver
// RichText.tsx / FormattedText.tsx para a renderização.
//
// Estilo Discord: enquanto se digita, os marcadores (`*`) aparecem esmaecidos e
// o miolo já com a formatação aplicada, tudo no próprio campo. Isso é feito com
// uma camada de realce ATRÁS de um <textarea> transparente (o textarea mantém
// cursor/seleção/IME/colar nativos, inclusive no celular). O negrito da camada
// usa `text-shadow` em vez de `font-weight` de propósito: peso real deixaria o
// texto mais largo que o do textarea por baixo e o cursor sairia do lugar.
//
// A barra B/I/lista aparece flutuando sobre a seleção (só quando há texto selecionado).

import { useRef, useState, type KeyboardEvent } from 'react'
import { flushSync } from 'react-dom'
import { BoldIcon, ItalicIcon, ListBulletIcon } from './icons'
import { continueList, toggleList, tokenizeRich, wrapSelection, type WrapSelectionResult } from '../lib/richTextEdit'
import { caretCoordinates } from '../lib/textareaCaret'

const ZWSP = '​'

interface ToolbarPos {
  top: number
  left: number
  /** true = seleção colada no topo; mostra a barra ABAIXO da seleção. */
  below: boolean
}

export function RichTextField({
  value,
  onChange,
  rows = 3,
  placeholder,
  ariaLabel,
  boldLabel,
  italicLabel,
  listLabel,
  className = '',
  autoFocus,
}: {
  value: string
  onChange: (value: string) => void
  rows?: number
  placeholder?: string
  ariaLabel?: string
  boldLabel: string
  italicLabel: string
  /** Rótulo do botão de lista (`- item`). */
  listLabel: string
  className?: string
  autoFocus?: boolean
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const [scrollTop, setScrollTop] = useState(0)
  const [toolbar, setToolbar] = useState<ToolbarPos | null>(null)

  function syncToolbar() {
    const el = ref.current
    if (!el || document.activeElement !== el || el.selectionStart === el.selectionEnd) {
      setToolbar(null)
      return
    }
    const start = caretCoordinates(el, el.selectionStart)
    const end = caretCoordinates(el, el.selectionEnd)
    const sameLine = Math.abs(start.top - end.top) < 1
    const top = start.top - el.scrollTop
    setToolbar({
      top,
      left: sameLine ? (start.left + end.left) / 2 : start.left,
      below: top < start.lineHeight + 8,
    })
  }

  function apply(result: WrapSelectionResult) {
    const el = ref.current
    if (!el) return
    // flushSync força o textarea a já estar com o novo valor no DOM antes de
    // restaurar a seleção — sem isso, setSelectionRange podia rodar contra o
    // valor antigo (mais curto) e ser recortado pelo navegador, deixando a
    // seleção errada pro próximo clique alternar (ex.: clicar negrito de novo
    // adicionava outro par de `**` em vez de remover o existente).
    flushSync(() => onChange(result.value))
    el.focus()
    el.setSelectionRange(result.selectionStart, result.selectionEnd)
    syncToolbar()
  }

  function format(marker: string) {
    const el = ref.current
    if (!el) return
    apply(wrapSelection(value, el.selectionStart, el.selectionEnd, marker))
  }

  function toggleListLines() {
    const el = ref.current
    if (!el) return
    apply(toggleList(value, el.selectionStart, el.selectionEnd))
  }

  // Enter numa linha `- ` continua a lista; em item vazio, sai dela.
  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.nativeEvent.isComposing) return
    const el = e.currentTarget
    const result = continueList(value, el.selectionStart, el.selectionEnd)
    if (!result) return
    e.preventDefault()
    apply(result)
  }

  const segments = tokenizeRich(value)

  return (
    <div className="relative rounded-lg bg-stone-800">
      {/* Camada de realce — alinhada caractere a caractere com o textarea. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-lg border border-transparent"
      >
        <div
          className="px-3 py-2 text-sm break-words whitespace-pre-wrap text-stone-100"
          style={{ transform: `translateY(${-scrollTop}px)` }}
        >
          {segments.map((seg, i) =>
            seg.marker ? (
              <span key={i} className="opacity-40">
                {seg.text}
              </span>
            ) : seg.bold || seg.italic ? (
              <span
                key={i}
                style={{
                  fontStyle: seg.italic ? 'italic' : undefined,
                  textShadow: seg.bold ? '0.02em 0 0 currentColor, -0.02em 0 0 currentColor' : undefined,
                }}
              >
                {seg.text}
              </span>
            ) : (
              <span key={i}>{seg.text}</span>
            ),
          )}
          {/* Mantém a altura da última linha quando o texto termina em quebra. */}
          {ZWSP}
        </div>
      </div>

      <textarea
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        onSelect={syncToolbar}
        onKeyUp={syncToolbar}
        onMouseUp={syncToolbar}
        onBlur={() => setToolbar(null)}
        rows={rows}
        placeholder={placeholder}
        aria-label={ariaLabel}
        autoFocus={autoFocus}
        className={`input relative bg-transparent text-transparent caret-stone-100 placeholder:text-stone-500 selection:bg-amber-600/40 ${className}`}
      />

      {toolbar && (
        <div
          className="absolute z-10 flex gap-0.5 rounded-lg border border-stone-700 bg-stone-900 p-0.5 shadow-lg"
          style={{
            top: toolbar.below ? toolbar.top + 24 : toolbar.top - 4,
            left: toolbar.left,
            transform: toolbar.below ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
          }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <button
            type="button"
            onClick={() => format('**')}
            title={boldLabel}
            aria-label={boldLabel}
            className="tap-icon h-7 min-h-7 w-7 min-w-7 text-stone-300 hover:bg-stone-700"
          >
            <BoldIcon className="text-xs" />
          </button>
          <button
            type="button"
            onClick={() => format('*')}
            title={italicLabel}
            aria-label={italicLabel}
            className="tap-icon h-7 min-h-7 w-7 min-w-7 text-stone-300 hover:bg-stone-700"
          >
            <ItalicIcon className="text-xs" />
          </button>
          <button
            type="button"
            onClick={toggleListLines}
            title={listLabel}
            aria-label={listLabel}
            className="tap-icon h-7 min-h-7 w-7 min-w-7 text-stone-300 hover:bg-stone-700"
          >
            <ListBulletIcon className="text-xs" />
          </button>
        </div>
      )}
    </div>
  )
}
