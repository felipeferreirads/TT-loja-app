// Unidades comerciais das linhas da nota (`document_items.unit`) e conversão de
// massa para quilos. Lista fechada com as unidades comuns de NF-e; um valor
// fora dela (ex.: vindo do XML) continua válido e aparece como opção extra na
// própria linha, sem ser perdido. Cópia idêntica em `loja-app/src/features/documents/itemUnits.ts`.

export const ITEM_UNITS = ['UN', 'PC', 'KG', 'G', 'TON', 'CT', 'CX', 'PAR', 'M', 'M2', 'M3', 'L'] as const
export type ItemUnit = (typeof ITEM_UNITS)[number]

/** Apelidos frequentes de `uCom` no XML da NF-e → unidade da lista. */
const UNIT_ALIASES: Record<string, ItemUnit> = {
  UND: 'UN',
  UNID: 'UN',
  UNIDADE: 'UN',
  PCS: 'PC',
  PCA: 'PC',
  PECA: 'PC',
  PÇ: 'PC',
  KGS: 'KG',
  KILO: 'KG',
  QUILO: 'KG',
  GR: 'G',
  GRS: 'G',
  GRAMA: 'G',
  T: 'TON',
  TN: 'TON',
  TONELADA: 'TON',
  CTS: 'CT',
  QUILATE: 'CT',
  CXA: 'CX',
  CAIXA: 'CX',
  MT: 'M',
  MTS: 'M',
  'M²': 'M2',
  'M³': 'M3',
  LT: 'L',
  LTS: 'L',
  LITRO: 'L',
}

/** Maiúsculas, sem espaços nem pontos; apelido conhecido vira a unidade da lista. Vazio vira nulo. */
export function normalizeUnit(raw: string | null | undefined): string | null {
  const cleaned = (raw ?? '').replace(/[\s.]/g, '').toUpperCase()
  if (cleaned === '') return null
  return UNIT_ALIASES[cleaned] ?? cleaned
}

/** Quilos por unidade das unidades de massa. */
const KG_PER_UNIT: Record<string, number> = { KG: 1, G: 0.001, TON: 1000, CT: 0.0002 }

export const isMassUnit = (unit: string | null | undefined): boolean => !!unit && unit in KG_PER_UNIT

/** Peso em kg pela unidade e quantidade; nulo se a unidade não é de massa ou falta a quantidade. */
export function weightKgFromUnit(unit: string | null | undefined, quantity: number | null): number | null {
  if (!unit || quantity == null || !isMassUnit(unit)) return null
  return Math.round(quantity * KG_PER_UNIT[unit] * 1e6) / 1e6
}

/** Destino da mercadoria da linha (`document_items.destination`, 0210). */
export const ITEM_DESTINATIONS = ['resale', 'collection', 'consumption'] as const
export type ItemDestination = (typeof ITEM_DESTINATIONS)[number]
