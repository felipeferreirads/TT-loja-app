import { Fragment, type ReactNode } from 'react'

// http(s):// ou www. até o próximo espaço/`<`; pontuação final fica fora do link.
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<]+/gi
const TRAILING_PUNCT_RE = /[.,;:!?)\]}'"]+$/

/** Quebra um trecho de texto puro em nós, transformando URLs em `<a>` clicáveis. */
export function linkify(text: string): ReactNode {
  const nodes: ReactNode[] = []
  let last = 0
  let key = 0
  URL_RE.lastIndex = 0
  let m: RegExpExecArray | null
  while ((m = URL_RE.exec(text))) {
    let url = m[0]
    const trail = url.match(TRAILING_PUNCT_RE)
    if (trail) url = url.slice(0, -trail[0].length)
    if (!url) continue
    if (m.index > last) nodes.push(<Fragment key={key++}>{text.slice(last, m.index)}</Fragment>)
    const href = /^www\./i.test(url) ? `https://${url}` : url
    nodes.push(
      <a
        key={key++}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all text-amber-400 underline hover:text-amber-300"
      >
        {url}
      </a>,
    )
    last = m.index + url.length
    URL_RE.lastIndex = last
  }
  if (last === 0) return text
  if (last < text.length) nodes.push(<Fragment key={key++}>{text.slice(last)}</Fragment>)
  return nodes
}
