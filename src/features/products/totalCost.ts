/** Cálculo puro do custo do produto: aquisição (`cost_price`) + custos adicionais (0047). */

const round2 = (n: number) => Math.round(n * 100) / 100

/** Soma dos custos adicionais por unidade; nulo sem lançamentos. */
export function extraCost(costs: { amount: number }[] | undefined): number | null {
  return costs && costs.length > 0 ? round2(costs.reduce((sum, c) => sum + c.amount, 0)) : null
}

/** Custo total por unidade; nulo quando não há aquisição nem adicional. */
export function totalCost(p: { cost_price: number | null; costs?: { amount: number }[] }): number | null {
  const extra = extraCost(p.costs)
  if (p.cost_price == null) return extra
  return round2(p.cost_price + (extra ?? 0))
}
