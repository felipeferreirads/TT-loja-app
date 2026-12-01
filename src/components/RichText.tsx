// Renderização de texto com negrito/itálico simples (**negrito**, *itálico*) e
// listas (`- item`), sem HTML — usado onde o app já guardava texto puro (notas,
// destaques, observações da Biblioteca) para não precisar migrar o schema pra
// rich text. Compartilhado com a loja (scripts/shared-ui.mjs): sem idioma nem domínio.

import { Fragment, type ReactNode } from 'react'
import { linkify } from '../lib/linkify'
import { richLines, type RichRun } from '../lib/richTextEdit'

function renderRuns(runs: RichRun[]): ReactNode {
  return runs.map((run, i) => {
    let node: ReactNode = <Fragment>{run.bold || run.italic ? run.text : linkify(run.text)}</Fragment>
    if (run.italic) node = <em>{node}</em>
    if (run.bold) node = <strong>{node}</strong>
    return <Fragment key={i}>{node}</Fragment>
  })
}

/**
 * Converte negrito, itálico (inclusive dentro de negrito) e itens de lista em nós React. Texto sem
 * marcação passa direto. O item de lista é um bloco (já quebra a linha sozinho), então a quebra de
 * linha do texto não é repetida ao lado dele.
 */
export function renderRichText(text: string): ReactNode {
  const lines = richLines(text)
  const out: ReactNode[] = []
  lines.forEach((line, i) => {
    if (i > 0 && !line.list && !lines[i - 1].list) out.push('\n')
    out.push(
      line.list ? (
        <span key={i} className="flex gap-[0.5em]">
          <span aria-hidden className="shrink-0">
            •
          </span>
          <span className="min-w-0">{renderRuns(line.runs)}</span>
        </span>
      ) : (
        <Fragment key={i}>{renderRuns(line.runs)}</Fragment>
      ),
    )
  })
  return out
}

/** `<p>` pronto com whitespace preservado + formatação aplicada — uso mais comum. */
export function RichText({ text, className = '' }: { text: string; className?: string }) {
  return <p className={`whitespace-pre-wrap ${className}`}>{renderRichText(text)}</p>
}
