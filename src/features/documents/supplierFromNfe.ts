// Dados do emitente da NF-e que completam o cadastro do fornecedor: só campos
// VAZIOS são preenchidos (o que já foi cadastrado prevalece). Lógica pura.
// Cópia idêntica em `loja-app/src/features/documents/supplierFromNfe.ts`.
import type { NfeIssuer } from './nfeXml'

/** Campos do cadastro de fornecedor que a nota pode completar. */
export interface SupplierFillable {
  state_registration: string | null
  address_zip: string | null
  address_street: string | null
  address_number: string | null
  address_complement: string | null
  address_district: string | null
  address_city: string | null
  address_state: string | null
  address_country: string | null
}

export type SupplierPatch = Partial<SupplierFillable>

const empty = (v: string | null | undefined) => !v || v.trim() === ''

/** Rótulos (para a confirmação) na ordem em que aparecem. */
const LABELS: Record<keyof SupplierFillable, string> = {
  state_registration: 'inscrição estadual',
  address_zip: 'CEP',
  address_street: 'logradouro',
  address_number: 'número',
  address_complement: 'complemento',
  address_district: 'bairro',
  address_city: 'cidade',
  address_state: 'estado',
  address_country: 'país',
}

/**
 * Campos vazios do fornecedor que o emitente da nota preenche. O estado vira o
 * código ISO (`BR-MG`) e o país "BR" só entra quando há endereço da nota.
 */
export function supplierPatchFromNfe(
  supplier: SupplierFillable,
  issuer: NfeIssuer,
): { patch: SupplierPatch; labels: string[] } {
  const patch: SupplierPatch = {}
  const put = <K extends keyof SupplierFillable>(key: K, value: string | null | undefined) => {
    if (empty(supplier[key]) && value && value.trim() !== '') patch[key] = value.trim()
  }
  put('state_registration', issuer.stateRegistration)
  put('address_zip', issuer.zip)
  put('address_street', issuer.street)
  put('address_number', issuer.number)
  put('address_complement', issuer.complement)
  put('address_district', issuer.district)
  put('address_city', issuer.city)
  put('address_state', issuer.state && /^[A-Za-z]{2}$/.test(issuer.state) ? `BR-${issuer.state.toUpperCase()}` : null)
  if (issuer.street || issuer.city) put('address_country', 'BR')
  const labels = (Object.keys(LABELS) as (keyof SupplierFillable)[]).filter((k) => patch[k] != null).map((k) => LABELS[k])
  return { patch, labels }
}
