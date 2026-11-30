// Rateio de frete e impostos nas linhas da nota (custo de aquisição). Lógica
// pura. Cópia idêntica em `loja-app/src/features/documents/nfeAllocation.ts`.

const round2 = (n: number) => Math.round(n * 100) / 100

export type AllocationBasis = 'value' | 'weight'

/**
 * Divide `extra` (R$) entre as linhas, proporcionalmente ao valor da linha ou ao
 * peso em kg. Cada parte tem 2 casas e a soma das partes é exatamente `extra`
 * (a sobra de arredondamento vai para a linha de maior base). Devolve `null`
 * quando não dá para ratear: sem linhas, base zerada ou alguma linha sem a base
 * escolhida.
 */
export function allocateExtras(
  rows: { total: number | null; weightKg: number | null }[],
  extra: number,
  basis: AllocationBasis,
): number[] | null {
  if (rows.length === 0 || !Number.isFinite(extra)) return null
  const bases = rows.map((r) => (basis === 'value' ? r.total : r.weightKg))
  if (bases.some((b) => b == null || b < 0)) return null
  const nums = bases as number[]
  const sum = nums.reduce((a, b) => a + b, 0)
  if (!(sum > 0)) return null

  const shares = nums.map((b) => round2((extra * b) / sum))
  const diff = round2(extra - shares.reduce((a, b) => a + b, 0))
  if (diff !== 0) {
    const largest = nums.indexOf(Math.max(...nums))
    shares[largest] = round2(shares[largest] + diff)
  }
  return shares
}

/** Custo de aquisição de uma linha: valor − desconto + frete + seguro + outras despesas + IPI + ICMS-ST. */
export function landedCost(parts: {
  total: number
  discount?: number | null
  freight?: number | null
  insurance?: number | null
  other?: number | null
  ipi?: number | null
  icmsSt?: number | null
}): number {
  return round2(
    parts.total - (parts.discount ?? 0) + (parts.freight ?? 0) + (parts.insurance ?? 0) + (parts.other ?? 0) + (parts.ipi ?? 0) + (parts.icmsSt ?? 0),
  )
}
