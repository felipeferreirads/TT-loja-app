// Aplica marcador de formatação (negrito/itálico) na seleção de um <textarea>,
// sem HTML — o texto guardado é markdown simples (**negrito**, *itálico*).
// Puro, testável: só calcula a nova string/seleção, não toca no DOM.

export interface WrapSelectionResult {
  value: string
  selectionStart: number
  selectionEnd: number
}

export function wrapSelection(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  marker: string,
): WrapSelectionResult {
  const selected = value.slice(selectionStart, selectionEnd)
  // Alternar: se a seleção já está entre os marcadores, remove em vez de duplicar.
  const before = value.slice(Math.max(0, selectionStart - marker.length), selectionStart)
  const after = value.slice(selectionEnd, selectionEnd + marker.length)
  if (selected && before === marker && after === marker) {
    const newValue = value.slice(0, selectionStart - marker.length) + selected + value.slice(selectionEnd + marker.length)
    return { value: newValue, selectionStart: selectionStart - marker.length, selectionEnd: selectionEnd - marker.length }
  }
  const newValue = value.slice(0, selectionStart) + marker + selected + marker + value.slice(selectionEnd)
  return selected
    ? { value: newValue, selectionStart: selectionStart + marker.length, selectionEnd: selectionEnd + marker.length }
    : { value: newValue, selectionStart: selectionStart + marker.length, selectionEnd: selectionStart + marker.length }
}

// --- Realce ao vivo (estilo Discord) -----------------------------------------
// Quebra o texto em pedaços para a camada de realce do editor: os marcadores
// (`*`, `**`, `***`) aparecem esmaecidos e o miolo com a formatação aplicada,
// sem esconder nada — o texto continua sendo o markdown puro digitado. A soma
// dos `text` de todos os segmentos é IDÊNTICA à string original (o realce fica
// alinhado caractere a caractere com o <textarea> por baixo). Mesma gramática
// de `FormattedText.tsx`/`RichText.tsx`: só esses três marcadores, sem
// atravessar quebra de linha (`.` não casa `\n`), do mais específico pro menos.

export interface RichSegment {
  text: string
  bold?: boolean
  italic?: boolean
  /** Marcador de sintaxe (`*`/`**`/`***`/`- `) — renderizado esmaecido. */
  marker?: boolean
  /** Marcador de item de lista (`- ` no início da linha). */
  list?: boolean
}

// --- Listas ------------------------------------------------------------------
// Item de lista = linha que começa com `- ` (hífen + espaço). Não usa `* ` de
// propósito: o asterisco é o marcador de itálico e "* a *b*" seria lido como
// itálico. Só um nível, sem lista numerada.

export const LIST_BULLET = '- '

/** `true` quando a linha é um item de lista. */
export function isListLine(line: string): boolean {
  return line.startsWith(LIST_BULLET)
}

/**
 * Liga/desliga a lista nas linhas tocadas pela seleção. Se todas as linhas
 * (não vazias) já são itens, remove o `- `; senão acrescenta nas que faltam.
 */
export function toggleList(value: string, selectionStart: number, selectionEnd: number): WrapSelectionResult {
  const lineStart = value.lastIndexOf('\n', selectionStart - 1) + 1
  // Seleção que termina logo após uma quebra de linha não puxa a linha seguinte.
  const effEnd = selectionEnd > selectionStart && value[selectionEnd - 1] === '\n' ? selectionEnd - 1 : selectionEnd
  const nl = value.indexOf('\n', effEnd)
  const lineEnd = nl === -1 ? value.length : nl
  const lines = value.slice(lineStart, lineEnd).split('\n')

  const considered = lines.length === 1 ? lines : lines.filter((l) => l !== '')
  const allList = considered.every(isListLine)
  const mapped = lines.map((l) => {
    if (allList) return isListLine(l) ? l.slice(LIST_BULLET.length) : l
    if (isListLine(l) || (l === '' && lines.length > 1)) return l
    return LIST_BULLET + l
  })

  const newValue = value.slice(0, lineStart) + mapped.join('\n') + value.slice(lineEnd)
  const firstDelta = mapped[0].length - lines[0].length
  const totalDelta = mapped.reduce((n, l, i) => n + l.length - lines[i].length, 0)
  const newStart = Math.max(lineStart, selectionStart + firstDelta)
  const newEnd = selectionEnd === selectionStart ? newStart : Math.max(newStart, selectionEnd + totalDelta)
  return { value: newValue, selectionStart: newStart, selectionEnd: newEnd }
}

/**
 * Enter dentro de uma lista: continua com um novo `- ` e, em item vazio, sai da
 * lista. Devolve `null` quando não se aplica (o Enter segue o comportamento normal).
 */
export function continueList(value: string, selectionStart: number, selectionEnd: number): WrapSelectionResult | null {
  if (selectionStart !== selectionEnd) return null
  const lineStart = value.lastIndexOf('\n', selectionStart - 1) + 1
  const before = value.slice(lineStart, selectionStart)
  // Cursor antes do fim do marcador: Enter comum.
  if (!isListLine(before)) return null
  const nl = value.indexOf('\n', selectionStart)
  const after = value.slice(selectionStart, nl === -1 ? value.length : nl)
  if (before === LIST_BULLET && after === '') {
    return { value: value.slice(0, lineStart) + value.slice(selectionStart), selectionStart: lineStart, selectionEnd: lineStart }
  }
  const insert = '\n' + LIST_BULLET
  const pos = selectionStart + insert.length
  return { value: value.slice(0, selectionStart) + insert + value.slice(selectionStart), selectionStart: pos, selectionEnd: pos }
}

// `(?!\*)` no negrito: em "**a *b***" o fechamento é o último par de `*`, não o
// primeiro, para o itálico aninhado fechar dentro do negrito.
const SEGMENT_RE = /(\*\*\*.+?\*\*\*|\*\*.+?\*\*(?!\*)|\*.+?\*)/g

// Divide nos `- ` do início de linha. O realce inline nunca atravessa quebra de
// linha, então separar antes da formatação não muda o resultado dela.
const LIST_SPLIT_RE = /((?:^|\n)- )/

export function tokenizeRich(text: string): RichSegment[] {
  const out: RichSegment[] = []
  text.split(LIST_SPLIT_RE).forEach((part, i) => {
    if (!part) return
    if (i % 2 === 0) {
      out.push(...tokenizeInline(part))
      return
    }
    if (part.startsWith('\n')) out.push({ text: '\n' })
    out.push({ text: LIST_BULLET, marker: true, list: true })
  })
  return out
}

function tokenizeInline(text: string, inherit: { bold?: boolean } = {}): RichSegment[] {
  const out: RichSegment[] = []
  const base = inherit.bold ? { bold: true } : {}
  // `split` com grupo de captura: índices ímpares são trechos que casaram o
  // regex (marcador garantido); pares são texto solto — que pode até começar e
  // terminar com `*` sem ser formatação, então não dá pra decidir só pelo texto.
  text.split(SEGMENT_RE).forEach((part, i) => {
    if (!part) return
    if (i % 2 === 0) {
      out.push({ text: part, ...base })
    } else if (part.startsWith('***')) {
      out.push({ text: '***', marker: true, ...base }, { text: part.slice(3, -3), bold: true, italic: true }, { text: '***', marker: true, ...base })
    } else if (part.startsWith('**')) {
      // Itálico pode ficar DENTRO do negrito (ex.: "**Dente de mamute (*Mammuthus* sp.)**").
      out.push({ text: '**', marker: true, ...base }, ...tokenizeInline(part.slice(2, -2), { bold: true }), { text: '**', marker: true, ...base })
    } else {
      out.push({ text: '*', marker: true, ...base }, { text: part.slice(1, -1), italic: true, ...base }, { text: '*', marker: true, ...base })
    }
  })
  return out
}

/** Trecho de texto já formatado (sem os marcadores) — para as exportações (PDF, planilha). */
export interface RichRun {
  text: string
  bold?: boolean
  italic?: boolean
}

/**
 * Mesma gramática de `tokenizeRich`, sem os marcadores: só o que deve ser
 * IMPRESSO, com negrito/itálico por trecho. Usado pela Ficha técnica
 * (react-pdf), pelo PDF-tabela (HTML) e pelo XLSX (rich text do ExcelJS).
 */
export function richRuns(text: string): RichRun[] {
  return toRuns(tokenizeRich(text))
}

function toRuns(segments: RichSegment[]): RichRun[] {
  return segments
    .filter((seg) => !seg.marker || seg.list)
    // Item de lista vira "• " no texto impresso (sem recuo suspenso nas exportações).
    .map(({ text: t, bold, italic, list }) => ({ text: list ? '• ' : t, ...(bold ? { bold } : {}), ...(italic ? { italic } : {}) }))
}

/** Uma linha do texto já formatada; `list` = item de lista (o `- ` já fora de `runs`). */
export interface RichLine {
  list: boolean
  runs: RichRun[]
}

/** Linha a linha, para a tela desenhar o recuo suspenso dos itens de lista. */
export function richLines(text: string): RichLine[] {
  return text.split('\n').map((line) =>
    // Conteúdo do item vai direto ao realce inline: "- - x" não vira lista dentro de lista.
    isListLine(line)
      ? { list: true, runs: toRuns(tokenizeInline(line.slice(LIST_BULLET.length))) }
      : { list: false, runs: toRuns(tokenizeInline(line)) },
  )
}

/** `true` quando o texto tem algum trecho em negrito/itálico. */
export function hasRichFormatting(text: string): boolean {
  return tokenizeRich(text).some((seg) => seg.marker)
}
