import { describe, expect, it } from 'vitest'
import type { NfeIssuer } from './nfeXml'
import { supplierPatchFromNfe, type SupplierFillable } from './supplierFromNfe'

const issuer: NfeIssuer = {
  tradeName: 'Forn X',
  stateRegistration: '0123456789',
  zip: '99300000',
  street: 'Rua A',
  number: '10',
  complement: null,
  district: 'Centro',
  city: 'Soledade',
  state: 'RS',
}
const blank: SupplierFillable = {
  state_registration: null,
  address_zip: null,
  address_street: null,
  address_number: null,
  address_complement: null,
  address_district: null,
  address_city: null,
  address_state: null,
  address_country: null,
}

describe('supplierPatchFromNfe', () => {
  it('preenche os campos vazios, com estado em ISO e país BR', () => {
    const { patch, labels } = supplierPatchFromNfe(blank, issuer)
    expect(patch).toEqual({
      state_registration: '0123456789',
      address_zip: '99300000',
      address_street: 'Rua A',
      address_number: '10',
      address_district: 'Centro',
      address_city: 'Soledade',
      address_state: 'BR-RS',
      address_country: 'BR',
    })
    expect(labels).toContain('inscrição estadual')
    expect(labels).toContain('estado')
    expect(labels).not.toContain('complemento')
  })

  it('não sobrescreve o que já está cadastrado', () => {
    const { patch } = supplierPatchFromNfe({ ...blank, state_registration: 'ISENTO', address_city: 'Porto Alegre' }, issuer)
    expect(patch.state_registration).toBeUndefined()
    expect(patch.address_city).toBeUndefined()
    expect(patch.address_street).toBe('Rua A')
  })

  it('sem endereço na nota não define país', () => {
    const { patch, labels } = supplierPatchFromNfe(blank, { ...issuer, street: null, city: null, zip: null, number: null, district: null, state: null })
    expect(patch).toEqual({ state_registration: '0123456789' })
    expect(labels).toEqual(['inscrição estadual'])
  })
})
