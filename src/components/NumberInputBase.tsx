import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react'
import type { InputHTMLAttributes } from 'react'
import { ChevronDownIcon, ChevronUpIcon } from './icons'

/**
 * Base compartilhada (catálogo e loja, ver scripts/shared-ui.mjs) — cada app usa o
 * invólucro `NumberInput` próprio, que passa os rótulos no idioma dele.
 *
 * Campo numérico com o seletor de incremento próprio do app, no lugar das setas
 * nativas do navegador (cinzas, minúsculas e fora do tema). Substitui direto
 * `<input type="number">`: aceita as mesmas props (`min`, `max`, `step`,
 * `value`/`defaultValue`, `onChange`, `onBlur`, `className`…) e repassa o `ref`
 * ao `<input>`.
 *
 * Comportamento:
 *  - as setas ficam dentro do campo, à direita, e acendem em âmbar ao passar o mouse;
 *  - clicar incrementa uma vez; manter pressionado repete após uma breve pausa;
 *  - o valor respeita `min`/`max`/`step` e é arredondado para evitar erros de
 *    ponto flutuante (0.1 + 0.2);
 *  - o evento `input` é disparado no próprio elemento, então `onChange` de
 *    campos controlados e não controlados recebe o novo valor normalmente;
 *  - o foco permanece no campo, para o `onBlur` existente continuar valendo.
 *
 * O CSS global (`index.css`) esconde as setas nativas de todo `type="number"`.
 *
 * Classes de layout do `className` (largura, margem, flex…) vão para o
 * invólucro; as demais ficam no `<input>`.
 */

export type NumberInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>

type Props = NumberInputProps & {
  /** Rótulos acessíveis (e dica) dos botões de seta; cada app passa o seu idioma. */
  increaseLabel: string
  decreaseLabel: string
}

/** Classes que posicionam o invólucro (largura, margem, flex, grid). */
const WRAPPER_CLASS = /^(?:[a-z0-9-]+:)*-?(?:w|min-w|max-w|m[trblxyse]?|flex|grow|shrink|basis|col-span|row-span|self|order)(?:-|$)/
const WIDTH_CLASS = /^(?:[a-z0-9-]+:)*(?:w|flex|basis|col-span)(?:-|$)/

function splitClassName(className: string | undefined) {
  const wrapper: string[] = []
  const input: string[] = []
  for (const token of (className ?? '').split(/\s+/).filter(Boolean)) {
    ;(WRAPPER_CLASS.test(token) ? wrapper : input).push(token)
  }
  return { wrapper, input, hasWidth: wrapper.some((token) => WIDTH_CLASS.test(token)) }
}

function decimalsOf(n: number): number {
  if (!Number.isFinite(n)) return 0
  const s = String(n)
  if (s.includes('e-')) return Number(s.split('e-')[1]) + (s.split('e-')[0].split('.')[1]?.length ?? 0)
  return s.split('.')[1]?.length ?? 0
}

function numberAttr(value: string | number | undefined): number | null {
  if (value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : parseFloat(value)
  return Number.isFinite(n) ? n : null
}

/** Grava o valor pelo setter nativo e avisa o React (campos controlados). */
function writeValue(el: HTMLInputElement, next: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(el, next)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

const HOLD_DELAY_MS = 400
const HOLD_INTERVAL_MS = 70

export const NumberInputBase = forwardRef<HTMLInputElement, Props>(function NumberInputBase(
  { className, min, max, step, disabled, readOnly, increaseLabel, decreaseLabel, ...rest },
  ref,
) {
  const inputRef = useRef<HTMLInputElement>(null)
  useImperativeHandle(ref, () => inputRef.current as HTMLInputElement)
  const timers = useRef<{ delay?: number; repeat?: number }>({})

  const stop = useCallback(() => {
    window.clearTimeout(timers.current.delay)
    window.clearInterval(timers.current.repeat)
    timers.current = {}
  }, [])
  useEffect(() => stop, [stop])

  const bump = useCallback(
    (direction: 1 | -1) => {
      const el = inputRef.current
      if (!el || el.disabled || el.readOnly) return
      const stepNum = step === 'any' ? 1 : (numberAttr(step) ?? 1)
      const minNum = numberAttr(min)
      const maxNum = numberAttr(max)
      const current = numberAttr(el.value)
      let next: number
      if (current === null) {
        // Campo vazio: seta pra cima parte do mínimo (ou 0 + passo), pra baixo do mínimo.
        next = direction === 1 ? (minNum ?? stepNum) : (minNum ?? 0)
      } else {
        next = current + direction * stepNum
      }
      if (minNum !== null && next < minNum) next = minNum
      if (maxNum !== null && next > maxNum) next = maxNum
      const decimals = Math.max(decimalsOf(stepNum), current === null ? 0 : decimalsOf(current))
      next = Number(next.toFixed(Math.min(decimals, 10)))
      writeValue(el, String(next))
      el.focus({ preventScroll: true })
    },
    [min, max, step],
  )

  const start = (direction: 1 | -1) => {
    stop()
    bump(direction)
    timers.current.delay = window.setTimeout(() => {
      timers.current.repeat = window.setInterval(() => bump(direction), HOLD_INTERVAL_MS)
    }, HOLD_DELAY_MS)
  }

  const { wrapper, input, hasWidth } = splitClassName(className)
  const inline = !hasWidth && !input.includes('input')
  const wrapperClass = ['number-input group relative', inline ? 'inline-block' : hasWidth ? 'block' : 'block w-full', ...wrapper].join(' ')
  const inactive = disabled || readOnly

  const stepper = (direction: 1 | -1) => (
    <button
      type="button"
      tabIndex={-1}
      disabled={inactive}
      aria-label={direction === 1 ? increaseLabel : decreaseLabel}
      title={direction === 1 ? increaseLabel : decreaseLabel}
      // Mantém o foco no campo (não dispara blur) e evita seleção de texto ao segurar.
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture?.(e.pointerId)
        start(direction)
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      className={`flex flex-1 touch-none items-center justify-center text-stone-400 transition-colors hover:bg-stone-700/70 hover:text-amber-400 active:bg-stone-700 active:text-amber-300 disabled:pointer-events-none ${
        direction === 1 ? 'rounded-t-md' : 'rounded-b-md'
      }`}
    >
      {direction === 1 ? <ChevronUpIcon className="h-3 w-3" strokeWidth={1.75} /> : <ChevronDownIcon className="h-3 w-3" strokeWidth={1.75} />}
    </button>
  )

  return (
    <div className={wrapperClass}>
      <input
        {...rest}
        ref={inputRef}
        type="number"
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        readOnly={readOnly}
        className={['w-full pr-8', ...input].join(' ')}
        onKeyDown={(e) => {
          rest.onKeyDown?.(e)
          if (e.defaultPrevented) return
          // O passo nativo por teclado some com `step="any"` em alguns navegadores; padroniza.
          if (e.key === 'ArrowUp' && step === 'any') {
            e.preventDefault()
            bump(1)
          } else if (e.key === 'ArrowDown' && step === 'any') {
            e.preventDefault()
            bump(-1)
          }
        }}
      />
      <div
        className={`absolute inset-y-1 right-1 flex w-5 flex-col overflow-hidden rounded-md opacity-30 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 ${
          inactive ? 'pointer-events-none !opacity-20' : ''
        }`}
      >
        {stepper(1)}
        {stepper(-1)}
      </div>
    </div>
  )
})
