// Posição (px) de um caractere dentro de um <textarea>, relativa à borda do
// elemento — usada para ancorar a barra de formatação flutuante sobre a seleção.
// Técnica do "espelho": um <div> fora de tela recebe a mesma tipografia/caixa do
// textarea e o texto até o índice pedido; um <span> logo depois marca o ponto e
// tem sua posição medida. Adaptado de component/textarea-caret-position (MIT).

const MIRRORED_PROPS = [
  'boxSizing',
  'width',
  'height',
  'overflowX',
  'overflowY',
  'borderTopWidth',
  'borderRightWidth',
  'borderBottomWidth',
  'borderLeftWidth',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'fontStyle',
  'fontVariant',
  'fontWeight',
  'fontStretch',
  'fontSize',
  'lineHeight',
  'fontFamily',
  'textAlign',
  'textTransform',
  'textIndent',
  'letterSpacing',
  'wordSpacing',
  'tabSize',
] as const

export interface CaretCoords {
  /** Distância do topo da borda do textarea ao topo da linha do caractere. */
  top: number
  /** Distância da borda esquerda do textarea ao caractere. */
  left: number
  /** Altura de uma linha, em px. */
  lineHeight: number
}

export function caretCoordinates(el: HTMLTextAreaElement, index: number): CaretCoords {
  const computed = getComputedStyle(el)
  const div = document.createElement('div')
  const style = div.style
  style.position = 'absolute'
  style.visibility = 'hidden'
  style.whiteSpace = 'pre-wrap'
  style.wordWrap = 'break-word'
  for (const prop of MIRRORED_PROPS) {
    // Índice camelCase: `getComputedStyle`/`style` aceitam a chave da CSSOM.
    ;(style as unknown as Record<string, string>)[prop] = (
      computed as unknown as Record<string, string>
    )[prop]
  }
  // O textarea some da rolagem quando o conteúdo cresce; o espelho não deve.
  style.overflow = 'hidden'

  div.textContent = el.value.slice(0, index)
  const span = document.createElement('span')
  // Conteúdo não vazio garante que o span tenha caixa para medir.
  span.textContent = el.value.slice(index) || '.'
  div.appendChild(span)

  document.body.appendChild(div)
  const lineHeight = parseInt(computed.lineHeight, 10) || Math.round(parseFloat(computed.fontSize) * 1.2)
  const coords: CaretCoords = {
    top: span.offsetTop + parseInt(computed.borderTopWidth, 10),
    left: span.offsetLeft + parseInt(computed.borderLeftWidth, 10),
    lineHeight,
  }
  document.body.removeChild(div)
  return coords
}
