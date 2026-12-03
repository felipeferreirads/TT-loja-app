# Custos adicionais, insumos, lotes e preço por kg

Plano aprovado em 03/12/2026. Só a loja.

## Decisões

- Custos gastos depois da compra são lançados **por unidade** no produto; em lote,
  "por peça" ou "total rateado".
- A venda **guarda o custo** do momento. Gasto lançado depois não muda venda antiga.
- `cost_price` continua sendo o custo de aquisição (confere com o documento da
  compra). Custo total = aquisição + adicionais.
- Valor de insumo é **gravado no lançamento**. "Atualizar com o valor atual" aplica o
  novo valor só ao que está em estoque, quando solicitado.

## Fases

1. **Custos adicionais por produto e custo na venda** (`0047`).
2. Insumos (produto "Outro" marcado como insumo, fora de vendas e exportação) e
   modelos de custo para serviços sem estoque.
3. Rateio de lote por unidade, peso, qualidade (fator: 0, 1, 2, 4...), peso ×
   qualidade e porcentagem; peça vendida mantém o custo; custos no lote.
4. Preço por kg ou por unidade, em produto e lote.

## Em aberto

- Fase 2: usar um insumo baixa o estoque dele? (proposta: sim)
- Fase 4: preço por kg serve só para calcular o preço da peça, ou há venda a granel
  (estoque em gramas)?
