// Lote e peças podem registrar o mesmo preço ou peso. Esta função decide quais
// registros ficam FORA de uma soma, para nada contar duas vezes. Nada é
// alterado no banco, e a contagem de itens não muda. Vale para o conjunto
// recebido: peça que não está nele não entra na decisão.

type LotNode = { id: string; parent_id: string | null }

function childrenByParent<T extends LotNode>(specimens: T[]): Map<string, T[]> {
  const ids = new Set(specimens.map((s) => s.id))
  const out = new Map<string, T[]>()
  for (const s of specimens) {
    if (!s.parent_id || !ids.has(s.parent_id)) continue
    const list = out.get(s.parent_id)
    if (list) list.push(s)
    else out.set(s.parent_id, [s])
  }
  return out
}

/**
 * Regra por lote (recursiva em sub-lotes):
 * - todas as peças com valor: somam as peças, o lote fica fora;
 * - alguma sem valor e lote com valor: soma o lote, as peças ficam fora;
 * - lote sem valor: somam as peças que tiverem.
 *
 * `piecesCanExceed` (peso): no caso parcial, se as peças já somam mais que o
 * lote, o valor do lote está defasado e somam as peças.
 */
export function lotExcludedIds<T extends LotNode>(
  specimens: T[],
  valueOf: (s: T) => number | null | undefined,
  { piecesCanExceed = false } = {},
): Set<string> {
  const children = childrenByParent(specimens)
  const excluded = new Set<string>()
  const visited = new Set<string>()

  const excludeBelow = (id: string) => {
    for (const child of children.get(id) ?? []) {
      if (excluded.has(child.id)) continue
      excluded.add(child.id)
      excludeBelow(child.id)
    }
  }

  const resolve = (s: T): { complete: boolean; sum: number } => {
    visited.add(s.id)
    const own = valueOf(s) ?? null
    const kids = (children.get(s.id) ?? []).filter((c) => !visited.has(c.id))
    if (kids.length === 0) return { complete: own != null, sum: own ?? 0 }

    const results = kids.map(resolve)
    const sum = results.reduce((total, r) => total + r.sum, 0)
    const complete = results.every((r) => r.complete)
    if (complete || own == null || (piecesCanExceed && sum > own)) {
      excluded.add(s.id)
      return { complete, sum }
    }
    excludeBelow(s.id)
    return { complete: true, sum: own }
  }

  const ids = new Set(specimens.map((s) => s.id))
  for (const s of specimens) if (!s.parent_id || !ids.has(s.parent_id)) resolve(s)
  return excluded
}
