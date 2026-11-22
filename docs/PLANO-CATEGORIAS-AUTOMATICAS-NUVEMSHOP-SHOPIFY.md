# Plano — categorias automáticas na Nuvemshop e na Shopify

> **Estado: ideia futura, nada implementado.** Registrado em 21/11/2026 a
> partir de uma conversa de análise. Os limites das plataformas abaixo vêm de
> conhecimento geral e **não foram conferidos na documentação atual**; validar
> antes de decidir (principalmente plano, tema e scripts da Nuvemshop).

## 1. Objetivo

Levar para a loja online (Nuvemshop e/ou Shopify) a mesma navegação das
categorias automáticas do app:

- **Localização**: continente → país (→ estado).
- **Escala de Tempo Geológica**: éon → era → período → época → andar.
- **Tabela Periódica / Química**: elemento (e cromóforo).

## 2. Como funciona hoje no app

As categorias automáticas **não existem como categorias no banco**. São
calculadas em memória a partir de campos do produto (`origin_country`,
`geological_time_id`, fórmula química) e por isso são somente-leitura e se
atualizam sozinhas quando o item muda. A parte visual (mapa por continente e
país, gráfico ICS, grade de elementos) é componente React próprio, em grande
parte compartilhado com o catálogo (`scripts/shared-ui.mjs`).

Na exportação, a loja já preenche `Categorias` (caminho "A > B") e `Tags` a
partir de `ecommerce_category_path` e `ecommerce_tags`
(`src/features/products/export/nuvemshop.ts`). Existe também exportação para
Shopify (ver `docs/indice-produtos.md`).

## 3. O que cada plataforma permite

| | Nuvemshop | Shopify |
|---|---|---|
| Categorias hierárquicas geradas dos dados | Sim: caminho no CSV ou API de categorias | Sim: coleções + menus (até 3 níveis) pela Admin API; ou coleções inteligentes por tag/metacampo, que se atualizam sozinhas |
| Filtro por atributo (país, período, elemento) | Limitado a categorias e tags | Bom: metacampos viram filtros de vitrine |
| Páginas visuais (mapa, linha do tempo, tabela periódica) | Difícil: tema mais fechado; exigiria script injetado (plano pago) ou app de parceiro | Natural: seções de tema em Liquid com SVG/JS; metaobjetos para dados de referência |
| Sincronização quando o item muda | Via API ou novo export | Via Admin API ou webhooks |

## 4. Proposta em duas etapas

### Etapa 1 — Dados (maior valor, menor custo)

Gerar, a partir dos campos do produto, o caminho de categoria e as tags:

- Localização: `América > Brasil > Minas Gerais` (usar os 5 continentes do app;
  Américas é um nó único).
- Tempo geológico: `Fanerozoico > Paleozoico > Devoniano`.
- Elementos: tags `elemento:Cu`, `cromoforo:Cr`.
- Tags planas para filtro: `pais:brasil`, `periodo:devoniano`.

Reaproveitar as funções puras que já existem (`lib/geoContinents`,
`lib/geologicalTimeTree`, `lib/chemicalFormula`) em vez de reimplementar.
Regras do `ecommerce_category_path` manual continuam valendo: automático só
preenche o que estiver vazio, ou entra como complemento (decidir).

Pontos a decidir:

- Gerar no export (CSV) ou gravar em `ecommerce_category_path`/`ecommerce_tags`
  quando o produto muda?
- Idioma e nomes das categorias na loja (PT na Nuvemshop; PT/EN na Shopify).
- Produtos privados ou fora da loja (`in_store = false`) não entram.

### Etapa 2 — Visual (só se a etapa 1 provar valor)

- **Shopify**: seção de tema reaproveitando `public/continents/*.svg` e
  bandeiras; cada região aponta para uma coleção. Gráfico ICS e tabela
  periódica como seções com dados em metaobjetos.
- **Nuvemshop**: mesmo resultado só com script customizado; mais frágil.

## 5. Recomendação

- Venda online como prioridade e visual como diferencial → **Shopify**.
- Nuvemshop obrigatória (mercado BR, meios de pagamento locais) → fazer só a
  etapa 1; a experiência visual ficará bem abaixo da do app.

## 6. Próximos passos quando retomar

1. Conferir o que já existe em `src/features/categories/` e no export
   (Nuvemshop e Shopify) para não duplicar.
2. Confirmar limites atuais das plataformas (plano, scripts, tema).
3. Desenhar a geração de caminho/tags (função pura + testes) e ligar ao export.
4. Só depois avaliar a etapa 2.
