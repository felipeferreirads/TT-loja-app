import { forwardRef } from 'react'
import { NumberInputBase } from './NumberInputBase'
import type { NumberInputProps } from './NumberInputBase'

/**
 * Campo numérico da loja: substitui `<input type="number">`. Invólucro fino
 * sobre `NumberInputBase` (compartilhado com o catálogo) que passa os rótulos
 * em português; o comportamento e o visual vivem na base.
 */
export const NumberInput = forwardRef<HTMLInputElement, NumberInputProps>(function NumberInput(props, ref) {
  return <NumberInputBase {...props} ref={ref} increaseLabel="Aumentar valor" decreaseLabel="Diminuir valor" />
})
