# Índice — `src/` fora de Produtos

Telas e módulos da loja além de `features/products/` (ver
`indice-produtos.md`). Arquivos marcados **[compartilhado]** são idênticos aos
do catálogo e só se editam no catálogo (`npm run ui:sync` na raiz do repo pai;
detalhes e chamadores em `../../docs/indice-compartilhados.md`).

## Casca do app

- `main.tsx` — bootstrap: registra o service worker e monta o `App` dentro do
  `QueryClientProvider` (`lib/queryClient.ts`).
- `App.tsx` — rotas (`react-router-dom` v7) dentro de `AuthProvider`,
  `ToastProvider`, `DialogProvider` e `RequireAuth`/`Layout`. Rotas em PT
  (`/produtos`, `/categorias/*`, `/vendas`, `/configuracoes`...).
- `components/Layout.tsx` — cabeçalho + sidebar (fixa no desktop, gaveta no
  celular, colapsável por dispositivo); botão de engrenagem para Configurações.
  Com interface de toque a barra fixa tem preferência própria
  (`tt_loja_sidebar_open_touch`) e nasce recolhida; o botão age só sobre a barra
  visível na largura atual e cruzar o breakpoint `md` fecha a gaveta. Monta o
  `PullToRefresh`.
- `components/PullToRefresh.tsx` — invólucro do gesto compartilhado
  (`PullToRefreshGesture`): rotas de lista da loja, revalida as consultas ativas
  (exceto dados de referência) e só bloqueia sem rede.
- `components/AppSidebar.tsx` — itens do menu (`NAV_ITEMS`) e Lixeira.
- `components/AppLogo.tsx` — mesma logo do catálogo (invertida em tema claro).
- `lib/theme.ts` + `themes.css` — temas (mesmas famílias do catálogo), só no
  `localStorage` (`tt_loja_*`). O seletor fica somente em Configurações →
  Aparência (não há menu de tema no cabeçalho, como no catálogo). "Seguir o tema do
  sistema" (`tt_loja_follow_system_theme`, `resolveTheme`) escolhe a variante
  clara/escura pelo navegador; o `index.html` espelha a regra antes do 1º paint
  e declara `color-scheme` (os temas claros usam `only light`) contra o modo
  escuro forçado do navegador.
- `index.css` — Tailwind 4, `.input`/`.select-trigger`/botões, variante
  `mouse:` (hover só com mouse de verdade e sem `data-touch-ui`; não usar `sm:`
  para isso) e utilitário `hit-expand` (área de toque de ~44px em botão pequeno
  posicionado).
- `pwa/register.ts` — service worker da PWA leve (precache do shell, checagem
  periódica de versão). Sem offline de dados.
- `components/ErrorBoundary.tsx` — erro de tela e de rota (arquivo sumido
  depois de atualização → recarregar).

## Autenticação e Configurações

- `features/auth/AuthProvider.tsx` — sessão do Supabase, `useUserId`.
- `features/auth/LoginPage.tsx` — login com a conta do dono (cadastro fechado).
- `features/auth/RequireAuth.tsx` — guarda de rota; envolve o `<Outlet/>` com
  `AppLockGate` (trava por PIN).
- `features/settings/SettingsPage.tsx` — Configurações (`/configuracoes`) no
  MESMO modelo do diálogo do catálogo: abas em chips (`SettingsTabBar`), a
  aba atual em `?aba=`. Todas as preferências são do dispositivo
  (`localStorage`, chaves `tt_loja_*`): a loja não tem tabela de preferências.
  Sem abas de idioma, código do item (SKU tem prefixos em Empresa), offline e
  coleções, que não se aplicam à loja.
  - `tabs/AppearanceTab.tsx` — `ThemeSettingsCard` (compartilhado) sobre
    `lib/theme.ts`; é o único seletor de tema do app (`subscribeTheme` mantém
    a tela em sincronia).
  - `tabs/DisplayTab.tsx` — interface de toque, cartão da grade (completo /
    foto e nome / só foto, nome sobre a foto) e formato da foto (quadrada /
    retrato).
  - `tabs/ProductsTab.tsx` — tipos de item habilitados, tipo sugerido ao criar
    e SKU automático. Nunca deixa desmarcar o último tipo.
  - `tabs/AccountTab.tsx` + `tabs/AppLockSection.tsx` — e-mail, trava por PIN
    (`SecurityCard`) e saída.
- `features/settings/prefs.ts` — hooks das preferências acima
  (`useCardMode`, `useCardPhotoFormat`, `useCardHoverName`, `useEnabledKinds`,
  `useDefaultKind`, `useSkuAuto`). Lidos por `ProductsPage` (cartão e filtro de
  tipo), `ProductCard`, `form/CommercialSection.tsx` (pílulas de tipo) e
  `ProductPage` (tipo inicial e SKU automático). O tipo do próprio produto e o
  filtro ativo continuam visíveis mesmo se o tipo foi desabilitado depois.
- `features/settings/appLock.ts` — instância da trava (`tt_loja_app_lock`) e
  textos em PT dos componentes compartilhados.
- **[compartilhado]** `components/SettingsUi.tsx` (card, toggle, grade de
  opções, cartão de segurança), `SettingsTabBar.tsx`, `ThemeSettingsCard.tsx`.
- **[compartilhado]** `lib/device.ts`, `lib/useTouchUi.ts`, `lib/haptics.ts`,
  `components/PullToRefreshGesture.tsx` (adaptação a tablet/toque).
- **[compartilhado]** `lib/appLock.ts`, `lib/pinHash.ts`,
  `components/PinPad.tsx`, `PinLockScreen.tsx`, `PinSetupDialog.tsx`.

## Categorias (`features/categories/`, 0042)

- `api.ts` — `store_categories`/`store_product_categories`: listar
  (`useCategories`, chave `['store-categories']`), criar, renomear, mover (sem
  ciclo), reordenar, cor, capa por produto, capa própria no R2 `store`
  (`categories/{id}/...`), excluir com as subcategorias (`deleted_at`),
  restaurar, excluir definitivamente; vínculo produto ⇄ categoria
  (`addProductsToCategory`, `removeProductsFromCategory`,
  `setProductCategories`). Reexporta a árvore de `lib/categoryTree.ts`.
- `CategoriesPage.tsx` — álbuns em grade (reordenar arrastando, `@dnd-kit`) ou
  lista aninhada; menu por álbum (renomear, capa, item da capa, cor, mover,
  reordenar, excluir); cartões das quatro categorias automáticas. Exporta
  `AlbumCollection`, `productsInCategory`, `derivedCoverUrl`, `itemsLabel`.
- `CategoryDetailPage.tsx` — subcategorias + `ProductsPage` com `scope`;
  "Subcategoria", "Produtos" (`documents/PickProductsDialog.tsx`) e "Remover da
  categoria" na seleção em massa.
- `ProductCategoriesSection.tsx` — seção "Categorias" da ficha do produto.
- `GeoCategoryPage.tsx` + `geoCategories.ts` — Distribuição Geográfica: mapa +
  continentes → países → produtos do país com chips por estado (`origin_state`).
  Sem mapa por estado (o catálogo usa `CountryStateMap` das Estatísticas).
- `GeologicalTimeCategoryPage.tsx` — escala ICS (pílulas Subépoca/Andar/
  Horizontal) → produtos de um nó (fósseis com `geological_time_id`, faixa
  incluída).
- `MineralSpeciesCategoryPage.tsx` — espécies dos minerais dos produtos
  (agrupar variedades pela espécie-mãe do Atlas, apenas principais, A → Z,
  lista ou grade em 3 tamanhos) → produtos da espécie. Capa = foto do primeiro
  produto (sem capa personalizada por espécie).
- `ChemistryCategoryPage.tsx` — tabela periódica dos elementos das fórmulas e
  cromóforos dos minerais (apenas principais, incluir/excluir cromóforos) →
  produtos do elemento. A fórmula vem do próprio mineral do produto.
- `Breadcrumb.tsx` — trilha das páginas de categoria.
- **[compartilhado]** `colors.ts`; componentes `CategoryChipPicker`,
  `VirtualCategoryTile`, `GeoTile`, `ContinentMap`(+`Mobile`),
  `GeologicalTimeChart`, `PeriodicTable`, `FullscreenOverlay`; libs
  `categoryTree`, `geoContinents`, `geologicalTimeTree`, `geologicalTimeChart`,
  `worldGeographies`, `chemicalFormula`, `data/chemicalElements`.
- `lib/geologicalTime.ts` — lado PT da escala (busca, nome, rótulo do rank,
  idade, rótulo de faixa), sobre `geologicalTimeTree`.
- `lib/worldTopo.ts` — busca do TopoJSON do mapa-múndi (sem cache offline);
  mesmo nome e interface do catálogo, usada pelos mapas compartilhados.

## Vendas, clientes e caixa

- `features/sales/SalesPage.tsx` — PDV (carrinho, desconto, adicional,
  pagamento, fiado com vencimento) e vendas recentes (recibo, nota fiscal
  vinculada).
- `features/sales/api.ts` — `create_store_sale` (venda + itens + baixa de
  estoque numa transação), marcar fiado como pago, recibo.
- `features/sales/ReceiptDialog.tsx` — recibo da venda.
- `features/customers/CustomersPage.tsx`, `CustomerPage.tsx` — lista e ficha do
  cliente (totais, ticket médio, histórico).
- `features/customers/api.ts` — clientes no cadastro COMPARTILHADO `suppliers`
  com `is_customer = true` (formulário = `SupplierFormDialog` com
  `role="customer"`); lixeira própria.
- `features/customers/purchaseHistory.ts` — compras de um cliente.
- `features/cash/CashPage.tsx`, `CashEntryFormDialog.tsx`,
  `RecurringExpenseFormDialog.tsx`, `api.ts` — fluxo de caixa
  (`store_cash_entries`) e gastos recorrentes (`store_recurring_expenses`).

## Fornecedores

- `features/suppliers/api.ts` — `suppliers` COMPARTILHADA com o catálogo: a
  loja vê `in_store = true` e `is_supplier = true`; criar reaproveita cadastro
  de mesmo nome; excluir só desliga `in_store` se o catálogo usa.
  `fetchSuppliersWithStorefronts` (chave `['suppliers-with-storefronts']`) traz
  as lojas (`supplier_storefronts`); `createStorefront`, `storefrontLabel`.
- `features/suppliers/SupplierPicker.tsx` — seletor fornecedor → loja, com
  texto livre e "cadastrar" (cópia do catálogo).
- `features/suppliers/SuppliersPage.tsx`, `SupplierFormDialog.tsx`,
  `ContactFields.tsx`, `contactEntries.ts` — lista e cadastro (PF/PJ, vários
  telefones e e-mails). A lista tem ordem por nome ou país e visualização em
  lista ou grade, guardadas no dispositivo.

## Documentos (`features/documents/`)

Tabela COMPARTILHADA `documents` (catálogo 0203 + loja 0038): a loja lista
`in_store = true`. Arquivos copiados do catálogo, sem i18n/PIN/exportar PDF.

- `DocumentsListPage.tsx`, `DocumentDetailPage.tsx`, `DocumentFormPage.tsx` —
  lista, ficha e formulário (NF-e, importação, pagamento, envio, comprovantes,
  titular, transportadora, arquivos por seção, produtos vinculados, venda
  vinculada `store_sale_id`). A lista alterna entre tabela e grade de cartões
  (`tt_loja_documents_view`).
- `api.ts` — CRUD, arquivos (bucket `documents`), excluir (desliga `in_store`
  se o documento também é da Coleção).
- `nfeXml.ts` (+ teste) — leitura do XML da NF-e para preencher o documento.
- `DocumentItemsEditor.tsx`, `totals.ts`, `documentTable.ts`,
  `TableMoreRow.tsx` — linhas da nota, totais por moeda, tabelas. Cada linha
  tem unidade em lista fechada, destino (revenda/coleção/uso e consumo; linha
  nova nasce `resale`), material (texto com sugestões do Atlas Mineral; o vínculo
  `material_ref_id` é resolvido ao salvar) e peso em kg (calculado nas unidades
  de massa, digitado nas demais) — colunas da migration 0210 do catálogo.
- `nfeAllocation.ts`, `supplierFromNfe.ts` (+ testes), `nfeXml.ts` — CÓPIAS do
  catálogo (custo de aquisição por linha, rateio de frete e impostos, CST/ICMS,
  natOp, data de saída, forma de pagamento, complemento do fornecedor pelos dados
  do emitente). O editor de linhas e o formulário seguem o catálogo (botão
  "Ratear", aviso de chave de acesso repetida, `findDocumentByNfeKey`).
- `costs.ts` (+ teste) — CÓPIA do catálogo: custos da compra em linhas
  (`document_costs`, 0212 do catálogo). `DocumentCostsEditor.tsx` é o editor e a
  tabela, igual ao do catálogo sem i18n.
- `itemUnits.ts` (+ teste) — lista de unidades, apelidos do XML, conversão de
  massa para kg e valores de destino. CÓPIA idêntica da do catálogo; o
  `nfeXml.ts` usa `normalizeUnit`.
- `TitularSelect.tsx` + `titulares.ts`, `TransportadoraSelect.tsx` +
  `transportadoras.ts` — cadastros auxiliares compartilhados.
- `LinkedSpecimens.tsx` — bloco SOMENTE LEITURA "Itens da coleção" da ficha:
  lê `document_specimens` do catálogo (mesmo projeto, RLS por dono); some se o
  documento não é da Coleção e não tem vínculo. O vínculo é editado só no
  catálogo. `api.ts` ganha `fetchSpecimensForDocument` e
  `setDocumentInCollection`; o formulário tem a chave "Também usar na Coleção"
  (`in_collection`), gravada à parte do `DocumentInput`. Desmarcar NÃO apaga
  vínculos (reaparecem se a marca voltar), ao contrário de excluir o documento.
- `PickProductsDialog.tsx` — seletor de produtos (também usado por Categorias e
  Lotes), com ordenação, lista ou grade e "Selecionar todos"
  (`products/ProductPicker.tsx`).
- `useDocumentFileUrl.ts` — URL assinada de arquivo do bucket `documents`.

## Estoque fiscal (`features/fiscalStock/`, rota `/estoque-fiscal`)

Saldo em kg por material (migration 0043 da loja + 0210 do catálogo). Plano:
`../../docs/PLANO-PAINEL-FISCAL-E-DOCUMENTOS-HIBRIDOS.md`.

- `FiscalStockPage.tsx` — período (este ano, ano anterior = inventário em 31/12,
  tudo, personalizado), aviso de dados faltando, tabela por material (saldo
  inicial, entradas, vendas, baixas, saldo final, custo médio, valor em estoque,
  total) com detalhe expansível dos movimentos, exportação CSV para o contador.
  Saldo negativo aparece em vermelho (saída sem entrada do mesmo material).
- `AdjustmentDialog.tsx` — registra baixa de peso (perda, quebra, amostra,
  doação, uso próprio, transferência para a coleção, beneficiamento). A baixa não
  altera `stock_quantity` dos produtos.
- `api.ts` — chamadas das funções `store_fiscal_*` e CRUD das baixas; o material
  da baixa é ligado ao Atlas Mineral ao salvar (`lookupMineral`).
- `LinesView.tsx` — aba "Por linha da nota": posição atual de cada linha de
  revenda (entrada, convertido em produtos, vendido, em estoque, granel restante,
  custo por kg), sem filtro de período. Dados de `store_fiscal_lines()` (0044).
- `fiscalStock.ts` (+ teste) — lógica pura: tipos, períodos, formatação, totais,
  textos do aviso de qualidade, `inventoryCsv` e `unitCostFromLine`.

Rastreio por linha (0044): o campo "Linha da nota de origem" fica na seção
"Aquisição e procedência" do produto (`products/form/AcquisitionSection.tsx`,
coluna `store_products.source_item_id`, no `draft.ts`). Escolher a linha vincula o
produto ao documento por gatilho do banco e oferece o botão "Usar R$ X como custo"
(custo por kg da linha × peso do produto). Escolher a linha também preenche, só nos
campos vazios, NCM, tipo fiscal (revenda), fornecedor, código do fornecedor e data de
aquisição (`pickSource`). O custo por kg usa o custo de aquisição (frete e impostos
inclusos, 0045). "Convertido" = unidades em estoque +
vendidas × peso unitário; o saldo por material continua sendo a visão fiscal.

Regras de cálculo (todas na view `store_fiscal_events`): entrada = linha de nota
com destino `resale` e peso, em documento `in_store` que não é nota de venda;
saída por venda = quantidade × (`weight_g` ou `weight_ct` × 0,2 g) do produto,
material = mineral principal do produto; chave do material = `material_ref_id`
do Atlas, senão o texto em minúsculas, senão "none". Variedade e espécie são
materiais distintos (Ametista ≠ Quartzo). Custo médio = valor das entradas ÷ kg
das entradas até a data final.

## Precificação, estatísticas, painel, empresa e lixeira

- `features/pricing/PricingPage.tsx`, `PresetSelect.tsx`, `api.ts` +
  `lib/pricing.ts` — calculadora (custo → preço por forma de pagamento; preço →
  líquido), parâmetros em `store_pricing_settings` e opções nomeadas em
  `store_pricing_presets`.
- `features/stats/ItemStatsTab.tsx` + `itemStats.ts` (`.test.ts`) — aba "Itens" (`/estatisticas?aba=itens`):
  estoque, valor, peso, países e cadastro pendente, só produtos em estoque. Custo,
  preço e peso são por unidade × quantidade; lote e peças não somam em dobro
  (`lib/lotExclusions.ts`).
- `features/stats/StatsPage.tsx`, `api.ts` + `lib/statsPeriod.ts` +
  `components/BarChart.tsx` — estatísticas financeiras (ticket médio, mais
  vendidos, margem e lucro líquido, faturamento mensal, comparação com o período
  anterior). Usa o custo pago (não o corrigido).
- `features/dashboard/DashboardPage.tsx` — Início: vendas recentes, estoque
  baixo (só produtos com estoque mínimo), a receber (fiados) e despesas
  recorrentes ainda não lançadas no mês.
- `features/company/CompanyPage.tsx`, `api.ts`, `SkuPrefixesSection.tsx` —
  dados da empresa e do sócio, documentos societários (bucket `store`) e
  prefixos de SKU.
- `features/trash/TrashPage.tsx`, `api.ts` — lixeira de produtos e clientes (15
  dias, purga ao abrir). Categorias excluídas ainda não aparecem aqui.

## Componentes genéricos (`components/`)

- `components/NumberInput.tsx` — invólucro do campo numérico (rótulos em PT) sobre `NumberInputBase.tsx` **[compartilhado]**; usar sempre em vez de `<input type="number">` (as setas nativas são escondidas em `index.css`). `form/Field.tsx` o usa quando `type="number"`.
- **[compartilhado]** `ActionMenu`, `AppSelect`, `Checkbox`, `ColumnsMenu`,
  `ExpandablePillSelect`, `FilterChip`, `InfoTooltip`, `OptionSelect`,
  `PromptDialog`, `SortPill`, `SortableTh`, `ViewModeSwitch`,
  `useDropdownPosition`, `usePortalDropdown`.
- Cópias com diferenças (candidatas a compartilhar): `ListToolbar`,
  `ToggleSwitch`, `HintSelect`, `ErrorBoundary`, `icons.tsx`.
- Próprios ou adaptados: `DialogProvider` (`useConfirm`/`useAlert`/`usePrompt`),
  `ToastProvider`, `BulkSelectionBar` (ações vêm de quem usa), `EmptyState`,
  `FileViewer` (PDF/imagem, pdfjs; usa o build `legacy` do pdfjs-dist, que traz os polyfills exigidos por navegadores de tablet mais antigos), `InlineQrScanner`, `SearchField` (busca com
  URL), `SearchSelect`, `SuggestInput` (sugestões assíncronas),
  `CountrySelect`, `SubdivisionSelect`, `LocalitySearchInput` (Edge Function
  `geocode`), `Flag`, `ColorSwatchSelect`, `MultiTagSelect`, `TypeFilterPills`,
  `SortControl`/`SortableHeader` (versões antigas), `BarChart`,
  `PickerControls` (barra de ordenação e visualização dos seletores, "Selecionar
  todos" e classes da grade de cartões).

## Bibliotecas (`lib/`)

- `supabase.ts` (cliente; "manter conectado"), `queryClient.ts` (React Query
  fora do React), `storage.ts` (Supabase Storage, bucket `store`),
  `r2Storage.ts` (R2 via Edge Function `r2-storage`; `uploadMediaMany` assina todos os caminhos numa chamada e envia em paralelo, tudo ou nada; buckets `store` e
  `media`).
- `format.ts` (moeda, data, país em pt-BR, bandeiras, `NWA_CODE`,
  `summarizeLocality`), `brMask.ts` (CPF/CNPJ/telefone), `url.ts`,
  `suggest.ts` (+ teste), `concurrency.ts` **[compartilhado]**.
- `mineralReference.ts` — Atlas Mineral (`minerals_reference`): busca, autofill
  com herança da espécie-mãe, sinônimos (`KNOWN_SYNONYMS`, cópia do catálogo).
- `fossilLookup.ts` (Edge Function `fossil-taxonomy`), `geocode.ts` (Edge
  Function `geocode`), `subdivisionReference.ts` (`subdivisions_reference`).
- `exchangeRate.ts` — PTAX do Banco Central (cópia do catálogo, sem i18n).
- `qrCamera.ts`, `qrSvg.ts`, `youtube.ts` — câmera/QR e YouTube.
- Hooks: `useIsMobile`, `useMediaQuery` **[compartilhado]**, `useLocalToggle`,
  `useLocalString`/`useLocalChoice` (texto e escolha entre valores, mesmo
  broadcast na aba; só da loja),
  `useLocalNumber` **[compartilhado]**, `usePersistedSort`, `usePersistedView`
  **[compartilhado]**, `useOptimisticOrder` **[compartilhado]**,
  `useLongPress` (vibração ao disparar; bloqueia o menu nativo do Android com
  toque), `useRowSelection`, `useFileDrop`; `device.ts` **[compartilhado]**
  (`isTouchUi`, `isTouchDevice`) e `useTouchUi` **[compartilhado]**.
- `types/db.ts` — tipos espelhando o schema (`store_*`, `documents`,
  `suppliers`, `geological_time`, categorias).

## Raiz do repositório da loja

- `package.json` — `dev`, `build` (`tsc && vite build`), `test` (Vitest),
  `postinstall` (`scripts/copy-pdfjs-wasm.mjs`, copia os módulos wasm do pdfjs
  para `public/`).
- `vite.config.ts` — Tailwind, PWA (`vite-plugin-pwa`, SW só no build).
- `vitest.config.ts` + `src/test/setup.ts` — testes (polyfill de storage).
- `public/` — ícones da PWA, imagens das categorias automáticas
  (`localizacao.png`, `escala-tempo-geologica.png`, `especie-mineral.png`,
  `quimica.png`), mapas dos continentes (`continents/*.svg`), `nwa.svg`, wasm do
  pdfjs.
- `iniciar.bat`/`iniciar.vbs` — atalhos para subir o servidor local.
- `.env` / `.env.example` — `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` (mesmo
  projeto do catálogo).
