// Leitura do XML da NF-e (layout nacional, `nfeProc`/`NFe`/`infNFe`) para
// preencher o documento. Lógica pura, sem DOM: o layout é fixo e o arquivo é
// pequeno, então um extrator por tag basta e roda igual no navegador e nos
// testes (Node). Aceita tags com prefixo de namespace (`<nfe:det>`).
//
// COPIADO do catálogo pessoal (`src/features/documents/nfeXml.ts`) — correção
// lá vale aqui também (e vice-versa).
import { normalizeUnit } from './itemUnits'
import { allocateExtras, landedCost } from './nfeAllocation'

/** Uma linha do quadro "Dados dos produtos" (elemento `det/prod`). */
export interface NfeItem {
  product_code: string | null
  description: string | null
  ncm: string | null
  cfop: string | null
  unit: string | null
  quantity: number | null
  unit_price: number | null
  total: number | null
  /** CST ou CSOSN do ICMS. */
  cst: string | null
  /** Alíquota do ICMS (%). */
  icms_rate: number | null
  /** Custo de aquisição: valor − desconto + frete + seguro + outras despesas + IPI + ICMS-ST. Nulo quando não há acréscimo nem desconto. */
  landed_total: number | null
}

/** Emitente da nota (fornecedor, numa nota de compra) — dados que completam o cadastro. */
export interface NfeIssuer {
  tradeName: string | null
  stateRegistration: string | null
  zip: string | null
  street: string | null
  number: string | null
  complement: string | null
  district: string | null
  city: string | null
  /** Sigla da UF (`MG`). */
  state: string | null
}

/** Formas de pagamento da NF-e (`tPag`). */
const PAYMENT_METHODS: Record<string, string> = {
  '01': 'Dinheiro',
  '02': 'Cheque',
  '03': 'Cartão de crédito',
  '04': 'Cartão de débito',
  '05': 'Crédito loja',
  '10': 'Vale alimentação',
  '11': 'Vale refeição',
  '12': 'Vale presente',
  '13': 'Vale combustível',
  '15': 'Boleto bancário',
  '16': 'Depósito bancário',
  '17': 'PIX',
  '18': 'Transferência bancária',
  '19': 'Programa de fidelidade',
  '90': 'Sem pagamento',
  '99': 'Outros',
}

export interface NfeData {
  /** Chave de acesso (44 dígitos). */
  key: string | null
  number: string | null
  series: string | null
  /** Data de emissão, `YYYY-MM-DD`. */
  issueDate: string | null
  protocol: string | null
  /** Emitente (fornecedor numa nota de compra). */
  issuerName: string | null
  /** Só dígitos (CNPJ ou CPF). */
  issuerTaxId: string | null
  recipientName: string | null
  recipientTaxId: string | null
  items: NfeItem[]
  /** Totais (`ICMSTot`). */
  goodsTotal: number | null
  freight: number | null
  insurance: number | null
  discount: number | null
  ipi: number | null
  icmsSt: number | null
  otherExpenses: number | null
  invoiceTotal: number | null
  carrierName: string | null
  /** Informações complementares (`infAdic/infCpl`). */
  additionalInfo: string | null
  /** Natureza da operação (`ide/natOp`). */
  operationNature: string | null
  /** Data de saída ou entrada da mercadoria, `YYYY-MM-DD`. */
  exitDate: string | null
  /** Forma de pagamento (`pag/detPag/tPag`) por extenso. */
  paymentMethod: string | null
  issuer: NfeIssuer
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

function decode(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, code: string) => {
      if (code[0] === '#') {
        const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
        return Number.isFinite(n) ? String.fromCodePoint(n) : m
      }
      return ENTITIES[code.toLowerCase()] ?? m
    })
    .trim()
}

const tagRe = (tag: string, flags = '') => new RegExp(`<(?:[\\w-]+:)?${tag}\\b([^>]*)>([\\s\\S]*?)</(?:[\\w-]+:)?${tag}>`, flags)

/** Conteúdo bruto (sem decodificar) do primeiro `<tag>` dentro de `xml`. */
function block(xml: string | null, tag: string): string | null {
  if (!xml) return null
  const m = tagRe(tag).exec(xml)
  return m ? m[2] : null
}

/** Todos os blocos `<tag>` (conteúdo bruto). */
function blocks(xml: string | null, tag: string): string[] {
  if (!xml) return []
  return [...xml.matchAll(tagRe(tag, 'g'))].map((m) => m[2])
}

/** Texto do primeiro `<tag>` (decodificado), nulo se ausente ou vazio. */
function text(xml: string | null, tag: string): string | null {
  const raw = block(xml, tag)
  if (raw == null) return null
  const v = decode(raw)
  return v === '' ? null : v
}

/** Número no formato do XML (ponto decimal). */
function number(xml: string | null, tag: string): number | null {
  const v = text(xml, tag)
  if (v == null) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

const digits = (v: string | null) => (v ? v.replace(/\D/g, '') || null : null)

/** Indica se o texto parece um XML de NF-e (tem `infNFe`). */
export function isNfeXml(xml: string): boolean {
  return tagRe('infNFe').test(xml)
}

/** Lê o XML da NF-e. Lança erro se o arquivo não for uma NF-e. */
export function parseNfeXml(xml: string): NfeData {
  const inf = block(xml, 'infNFe')
  if (inf == null) throw new Error('O arquivo não é um XML de NF-e.')

  const infAttrs = tagRe('infNFe').exec(xml)?.[1] ?? ''
  const idKey = /Id\s*=\s*"NFe(\d{44})"/.exec(infAttrs)?.[1] ?? null
  const prot = block(xml, 'infProt')

  const ide = block(inf, 'ide')
  const emit = block(inf, 'emit')
  const enderEmit = block(emit, 'enderEmit')
  const dest = block(inf, 'dest')
  const tot = block(block(inf, 'total'), 'ICMSTot')
  const transp = block(inf, 'transp')
  const rawDate = text(ide, 'dhEmi') ?? text(ide, 'dEmi')

  const lineExtras: { freight: number; insurance: number; other: number }[] = []
  const items: NfeItem[] = blocks(inf, 'det').map((det) => {
    const prod = block(det, 'prod')
    const imposto = block(det, 'imposto')
    const icms = block(imposto, 'ICMS')
    const total = number(prod, 'vProd')
    const freight = number(prod, 'vFrete') ?? 0
    const insurance = number(prod, 'vSeg') ?? 0
    const other = number(prod, 'vOutro') ?? 0
    const discount = number(prod, 'vDesc') ?? 0
    const ipi = number(block(imposto, 'IPI'), 'vIPI') ?? 0
    const icmsSt = number(icms, 'vICMSST') ?? 0
    lineExtras.push({ freight, insurance, other })
    const adjusted = freight + insurance + other + ipi + icmsSt - discount
    return {
      product_code: text(prod, 'cProd'),
      description: text(prod, 'xProd'),
      ncm: text(prod, 'NCM'),
      cfop: text(prod, 'CFOP'),
      unit: normalizeUnit(text(prod, 'uCom')),
      quantity: number(prod, 'qCom'),
      unit_price: number(prod, 'vUnCom'),
      total,
      cst: text(icms, 'CST') ?? text(icms, 'CSOSN'),
      icms_rate: number(icms, 'pICMS'),
      landed_total:
        total == null || adjusted === 0 ? null : landedCost({ total, discount, freight, insurance, other, ipi, icmsSt }),
    }
  })

  // Frete, seguro e outras despesas só no total da nota (não por linha): ratear pelo valor das linhas.
  const docExtras = (number(tot, 'vFrete') ?? 0) + (number(tot, 'vSeg') ?? 0) + (number(tot, 'vOutro') ?? 0)
  const lineExtrasSum = lineExtras.reduce((a, l) => a + l.freight + l.insurance + l.other, 0)
  if (docExtras > 0 && lineExtrasSum === 0) {
    const shares = allocateExtras(items.map((i) => ({ total: i.total, weightKg: null })), docExtras, 'value')
    if (shares) {
      items.forEach((it, idx) => {
        if (it.total != null) it.landed_total = round2((it.landed_total ?? it.total) + shares[idx])
      })
    }
  }

  return {
    key: digits(text(prot, 'chNFe')) ?? idKey,
    number: text(ide, 'nNF'),
    series: text(ide, 'serie'),
    issueDate: rawDate ? rawDate.slice(0, 10) : null,
    protocol: text(prot, 'nProt'),
    issuerName: text(emit, 'xNome'),
    issuerTaxId: digits(text(emit, 'CNPJ') ?? text(emit, 'CPF')),
    recipientName: text(dest, 'xNome'),
    recipientTaxId: digits(text(dest, 'CNPJ') ?? text(dest, 'CPF')),
    items,
    goodsTotal: number(tot, 'vProd'),
    freight: number(tot, 'vFrete'),
    insurance: number(tot, 'vSeg'),
    discount: number(tot, 'vDesc'),
    ipi: number(tot, 'vIPI'),
    icmsSt: number(tot, 'vST'),
    otherExpenses: number(tot, 'vOutro'),
    invoiceTotal: number(tot, 'vNF'),
    carrierName: text(block(transp, 'transporta'), 'xNome'),
    additionalInfo: text(block(inf, 'infAdic'), 'infCpl'),
    operationNature: text(ide, 'natOp'),
    exitDate: ((v) => (v ? v.slice(0, 10) : null))(text(ide, 'dhSaiEnt') ?? text(ide, 'dSaiEnt')),
    paymentMethod: ((code) => (code ? (PAYMENT_METHODS[code] ?? null) : null))(text(block(block(inf, 'pag'), 'detPag'), 'tPag')),
    issuer: {
      tradeName: text(emit, 'xFant'),
      stateRegistration: text(emit, 'IE'),
      zip: digits(text(enderEmit, 'CEP')),
      street: text(enderEmit, 'xLgr'),
      number: text(enderEmit, 'nro'),
      complement: text(enderEmit, 'xCpl'),
      district: text(enderEmit, 'xBairro'),
      city: text(enderEmit, 'xMun'),
      state: text(enderEmit, 'UF'),
    },
  }
}

const round2 = (n: number) => Math.round(n * 100) / 100

/**
 * Valores da compra a partir dos totais da nota, no formato de "Valores da
 * compra": produtos (já com o desconto), frete e impostos/taxas somados
 * por fora do preço (IPI, ICMS-ST, seguro, outras despesas). O ICMS próprio
 * não entra: já está embutido no preço dos produtos.
 */
export function nfeAmounts(d: NfeData): { goods: number | null; freight: number | null; fees: number | null } {
  const goods = d.goodsTotal == null ? null : round2(d.goodsTotal - (d.discount ?? 0))
  const feeParts = [d.ipi, d.icmsSt, d.insurance, d.otherExpenses].filter((v): v is number => v != null && v !== 0)
  return {
    goods,
    freight: d.freight != null && d.freight !== 0 ? d.freight : null,
    fees: feeParts.length > 0 ? round2(feeParts.reduce((a, b) => a + b, 0)) : null,
  }
}
