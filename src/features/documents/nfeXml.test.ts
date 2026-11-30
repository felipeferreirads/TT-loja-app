import { describe, expect, it } from 'vitest'
import { isNfeXml, nfeAmounts, parseNfeXml } from './nfeXml'

// Layout nacional da NF-e (nfeProc), com os valores de uma nota real de compra.
const XML = `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00">
<NFe><infNFe Id="NFe43261100695931000151550010000079661560622140" versao="4.00">
<ide><cUF>43</cUF><natOp>Venda de Mercadorias para Outros Estados</natOp><serie>1</serie><nNF>7966</nNF>
<dhEmi>2026-11-17T13:46:01-03:00</dhEmi></ide>
<emit><CNPJ>00695931000151</CNPJ><xNome>Bortoluzzi Com e Exp de Pedras Preciosas Ltda</xNome></emit>
<dest><CNPJ>69421122000158</CNPJ><xNome>TESOUROS DA TERRA ECOMMERCE LTDA</xNome></dest>
<det nItem="1"><prod><cProd>030019</cProd><cEAN>SEM GTIN</cEAN><xProd>DRUZAS DE AMETISTA EM BRUTO</xProd>
<NCM>71031000</NCM><CFOP>6102</CFOP><uCom>KG</uCom><qCom>234.4900</qCom><vUnCom>11.0000000000</vUnCom>
<vProd>2579.39</vProd></prod><imposto><ICMS><ICMS00><vICMS>309.53</vICMS></ICMS00></ICMS></imposto></det>
<det nItem="2"><prod><cProd>A&amp;B</cProd><xProd>GEODO &quot;CAPELA&quot;</xProd><NCM>71031000</NCM>
<CFOP>6102</CFOP><uCom>UN</uCom><qCom>2.0000</qCom><vUnCom>50.00</vUnCom><vProd>100.00</vProd></prod></det>
<total><ICMSTot><vICMS>309.53</vICMS><vST>0.00</vST><vProd>2679.39</vProd><vFrete>0.00</vFrete><vSeg>0.00</vSeg>
<vDesc>10.00</vDesc><vIPI>5.00</vIPI><vOutro>0.00</vOutro><vNF>2674.39</vNF></ICMSTot></total>
<transp><modFrete>0</modFrete><transporta><CNPJ>89317697000132</CNPJ><xNome>TW TRANSPORTES E LOGISTICA LTDA</xNome></transporta></transp>
<infAdic><infCpl>ROMANEIO No 007787/2026</infCpl></infAdic>
</infNFe></NFe>
<protNFe versao="4.00"><infProt><chNFe>43261100695931000151550010000079661560622140</chNFe>
<nProt>243260478375457</nProt></infProt></protNFe>
</nfeProc>`

describe('parseNfeXml', () => {
  const d = parseNfeXml(XML)

  it('lê a identificação da nota', () => {
    expect(d.key).toBe('43261100695931000151550010000079661560622140')
    expect(d.number).toBe('7966')
    expect(d.series).toBe('1')
    expect(d.issueDate).toBe('2026-11-17')
    expect(d.protocol).toBe('243260478375457')
    expect(d.issuerTaxId).toBe('00695931000151')
    expect(d.issuerName).toBe('Bortoluzzi Com e Exp de Pedras Preciosas Ltda')
    expect(d.recipientTaxId).toBe('69421122000158')
    expect(d.carrierName).toBe('TW TRANSPORTES E LOGISTICA LTDA')
    expect(d.additionalInfo).toBe('ROMANEIO No 007787/2026')
  })

  it('lê todas as linhas de produto, com entidades decodificadas', () => {
    expect(d.items).toHaveLength(2)
    expect(d.items[0]).toEqual({
      product_code: '030019',
      description: 'DRUZAS DE AMETISTA EM BRUTO',
      ncm: '71031000',
      cfop: '6102',
      unit: 'KG',
      quantity: 234.49,
      unit_price: 11,
      total: 2579.39,
      cst: null,
      icms_rate: null,
      landed_total: null,
    })
    expect(d.items[1].product_code).toBe('A&B')
    expect(d.items[1].description).toBe('GEODO "CAPELA"')
  })

  it('valores da compra: desconto abatido dos produtos, IPI em impostos, frete zero vira vazio', () => {
    expect(nfeAmounts(d)).toEqual({ goods: 2669.39, freight: null, fees: 5 })
  })

  it('aceita tags com prefixo de namespace e chave só no atributo Id', () => {
    const xml = `<nfe:NFe><nfe:infNFe Id="NFe${'1'.repeat(44)}"><nfe:ide><nfe:nNF>12</nfe:nNF></nfe:ide></nfe:infNFe></nfe:NFe>`
    const p = parseNfeXml(xml)
    expect(p.key).toBe('1'.repeat(44))
    expect(p.number).toBe('12')
    expect(p.items).toEqual([])
  })

  it('natureza da operação e dados de pagamento ausentes ficam nulos', () => {
    expect(d.operationNature).toBe('Venda de Mercadorias para Outros Estados')
    expect(d.exitDate).toBeNull()
    expect(d.paymentMethod).toBeNull()
    expect(d.issuer.stateRegistration).toBeNull()
  })

  it('recusa arquivo que não é NF-e', () => {
    expect(isNfeXml('<xml><a/></xml>')).toBe(false)
    expect(() => parseNfeXml('<xml><a/></xml>')).toThrow()
  })
})

// Nota com acréscimos e desconto por linha, CST/ICMS, emitente completo e pagamento.
const XML_EXTRAS = `<nfeProc><NFe><infNFe Id="NFe${'2'.repeat(44)}">
<ide><natOp>Compra para comercialização</natOp><nNF>10</nNF><dhEmi>2026-11-20T10:00:00-03:00</dhEmi><dhSaiEnt>2026-11-21T08:00:00-03:00</dhSaiEnt></ide>
<emit><CNPJ>11222333000181</CNPJ><xNome>Fornecedor X Ltda</xNome><xFant>Forn X</xFant>
<enderEmit><xLgr>Rua A</xLgr><nro>10</nro><xCpl>Sala 2</xCpl><xBairro>Centro</xBairro><cMun>4320909</cMun><xMun>Soledade</xMun><UF>RS</UF><CEP>99300000</CEP></enderEmit>
<IE>0123456789</IE></emit>
<det nItem="1"><prod><cProd>1</cProd><xProd>Lote A</xProd><NCM>71031000</NCM><CFOP>5102</CFOP><uCom>KGS</uCom><qCom>10</qCom><vUnCom>100</vUnCom>
<vProd>1000.00</vProd><vFrete>50.00</vFrete><vDesc>20.00</vDesc></prod>
<imposto><ICMS><ICMS10><orig>0</orig><CST>10</CST><pICMS>12.00</pICMS><vICMSST>30.00</vICMSST></ICMS10></ICMS><IPI><IPITrib><CST>50</CST><vIPI>15.00</vIPI></IPITrib></IPI></imposto></det>
<total><ICMSTot><vProd>1000.00</vProd><vFrete>50.00</vFrete><vNF>1075.00</vNF></ICMSTot></total>
<pag><detPag><tPag>15</tPag><vPag>1075.00</vPag></detPag></pag>
</infNFe></NFe></nfeProc>`

// Frete só no total da nota: rateado pelo valor das linhas.
const XML_FREIGHT_TOTAL = `<nfeProc><NFe><infNFe Id="NFe${'3'.repeat(44)}"><ide><nNF>11</nNF></ide>
<det nItem="1"><prod><xProd>A</xProd><uCom>UN</uCom><qCom>1</qCom><vProd>600.00</vProd></prod></det>
<det nItem="2"><prod><xProd>B</xProd><uCom>UN</uCom><qCom>1</qCom><vProd>400.00</vProd></prod></det>
<total><ICMSTot><vProd>1000.00</vProd><vFrete>100.00</vFrete><vNF>1100.00</vNF></ICMSTot></total>
</infNFe></NFe></nfeProc>`

describe('parseNfeXml — custo de aquisição e dados extras', () => {
  const d = parseNfeXml(XML_EXTRAS)

  it('custo da linha = valor − desconto + frete + IPI + ICMS-ST; lê CST e alíquota', () => {
    expect(d.items[0].landed_total).toBe(1075)
    expect(d.items[0].cst).toBe('10')
    expect(d.items[0].icms_rate).toBe(12)
    expect(d.items[0].unit).toBe('KG')
  })

  it('lê natureza da operação, data de saída e forma de pagamento', () => {
    expect(d.operationNature).toBe('Compra para comercialização')
    expect(d.exitDate).toBe('2026-11-21')
    expect(d.paymentMethod).toBe('Boleto bancário')
  })

  it('lê os dados do emitente', () => {
    expect(d.issuer).toEqual({
      tradeName: 'Forn X',
      stateRegistration: '0123456789',
      zip: '99300000',
      street: 'Rua A',
      number: '10',
      complement: 'Sala 2',
      district: 'Centro',
      city: 'Soledade',
      state: 'RS',
    })
  })

  it('frete só no total da nota é rateado pelo valor das linhas', () => {
    const p = parseNfeXml(XML_FREIGHT_TOTAL)
    expect(p.items.map((i) => i.landed_total)).toEqual([660, 440])
  })
})
