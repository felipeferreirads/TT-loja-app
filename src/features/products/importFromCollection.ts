import { supabase } from '../../lib/supabase'
import type { SizeClass, StoreItemKind, StoreProductInput } from '../../types/db'
import { rocksSectionApplies } from './form/rockFields'
import { createProduct, updateProduct, addProductMineral, addProductRock, addFossilSpecies, linkQrAlias } from './api'
import { markProductsChanged } from './productsCache'
import { addYoutubeVideo } from './youtubeVideos'
import { fetchSkuPrefixes, suggestSku } from './skuPrefixes'

// ============================================================
// Importar da Coleção pessoal (Tesouros da Terra) pra Produtos da loja.
//
// Mesmo projeto Supabase (ver claude.md §1) — lê direto as tabelas do
// catálogo pessoal (`specimens` e satélites) com o client desta app, sem
// Edge Function própria. Só os campos usados aqui estão tipados; não
// reaproveita src/types/db.ts do catálogo pessoal (repositório separado,
// convenção de cópia — claude.md §2), então essas interfaces são um
// subconjunto local, não um espelho completo.
//
// Regra da transferência (docs/PROJETO-APP-LOJA.md §5, decisão de
// 18/08/2026 revista nesta sessão): o produto novo nasce com O MESMO uuid
// do specimen de origem — não um `source_specimen_id` de FK solta. Isso
// mantém etiqueta QR física, histórico e o vínculo dos dois lados usando a
// MESMA chave, sem tabela de alias nem sincronização. O specimen original
// nunca é apagado: fica marcado `is_sold = true` no catálogo (mesmo campo
// que já existe pra "ex-coleção"), o que já o esconde da listagem padrão.
//
// Lotes: a peça pertence a um app só, o LOTE existe nos dois. Importar uma peça
// de lote cria o lote na loja (mesmo uuid, sem estoque, custo nem peso) e liga a
// peça a ele; o lote continua na coleção, sem `is_sold` (ver `ensureStoreLot`).
// O mesmo vale quando o próprio lote é selecionado e tem peças.
// ============================================================

/** "other" = tipo "Outro" do catálogo (0182): nome, subtipo e atributos livres direto em `specimens`. */
type CatalogSpecimenType = 'mineral' | 'fossil' | 'meteorite' | 'other'

interface CatalogMedia {
  id: string
  kind: 'image' | 'video'
  storage_path: string
  is_cover: boolean
  sort_order: number
}

interface CatalogYoutubeVideo {
  id: string
  youtube_id: string
  title: string | null
  sort_order: number
}

interface CatalogMineralDetails {
  species: string | null
  special_properties: string | null
  is_gem: boolean
  cut_type: string | null
  gem_shape: string | null
  gem_cut_style: string | null
  cut_name: string | null
  gem_treatment: string | null
  crystal_features?: string | null
  phosphorescence_color?: string | null
  color: string | null
  color_secondary: string | null
  uv_color: string | null
  iridescence_color: string | null
  play_of_color: string | null
}

interface CatalogFossilDetails {
  display_name: string | null
  restoration: string | null
  host_rock?: string | null
  period_era: string | null
  age: string | null
  /** Tempo geológico (faixa, 0169 do catálogo): início e fim. */
  geological_time_id?: string | null
  geological_time_end_id?: string | null
}

interface CatalogMeteoriteDetails {
  name: string | null
  category: string | null
  classification: string | null
  group_name: string | null
  type_name: string | null
  structure: string | null
  material: string | null
  shock: string | null
  weathering: string | null
  age: string | null
  fall_observed: boolean | null
  fall_date: string | null
  found_date: string | null
  total_mass: string | null
  largest_fragment: string | null
  largest_fragment_dimensions: string | null
  crust_fusion: string | null
  weathering_specimen: string | null
  chondrules_visible: string | null
  cut_sliced: string | null
  polished: string | null
  acid_etched: string | null
  individual_fragment: string | null
  end_cut: string | null
  polished_window: string | null
  metal_matrix_visible: string | null
  olivine_visible: string | null
  magnetism: string | null
  /** Corpo de origem (0187 do catálogo): mars | moon | vesta | asteroid_belt | unknown. */
  parent_body: string | null
}

/** Rocha da amostra do catálogo pessoal (`specimen_rocks`, 0186). */
interface CatalogSpecimenRock {
  name: string | null
  rock_type: string | null
  subtype: string | null
  grain_size: string | null
  texture: string | null
  structure: string | null
  color_index: string | null
  hcl_reaction: string | null
  role: string | null
  protolith: string | null
  cement: string | null
  grain_roundness: string | null
  crater: string | null
  notes: string | null
  sort_order: number
}

interface CatalogSpecimenMineral {
  name: string
  mineral_reference_id: string | null
  formula: string | null
  formula_name: string | null
  mineral_class: string | null
  group_name: string | null
  hardness: string | null
  tenacity: string | null
  cleavage: string | null
  fracture: string | null
  streak: string | null
  density: string | null
  crystal_system: string | null
  luster: string | null
  transparency: string | null
  refractive_index: string | null
  color_cause: string | null
  chromophore: string | null
  /** Ocorrência no item e mineral principal (0198/0207 do catálogo). */
  role?: string | null
  is_main?: boolean | null
  auto_fields: string[]
  sort_order: number
}

interface CatalogFossilSpecies {
  name: string | null
  popular_name: string | null
  quantity: number
  integrity: string | null
  specimen_dimensions: string | null
  kingdom: string | null
  taxon_type: string | null
  phylum: string | null
  taxon_class: string | null
  taxon_order: string | null
  family: string | null
  clades: string | null
  sort_order: number
}

interface CatalogSpecimenFull {
  id: string
  code_global: number | null
  parent_id: string | null
  lot_suffix: string | null
  is_lot_summary: boolean
  deleted_at: string | null
  type: CatalogSpecimenType
  /** Tipo "Outro" (0182 do catálogo): nome, subtipo e atributos livres. Nulos nos demais tipos. */
  name?: string | null
  subtype?: string | null
  custom_fields?: { label: string; value: string }[] | null
  origin_country: string | null
  origin_state: string | null
  origin: string | null
  origin_short: string | null
  /** Tratamento do exemplar (0194 do catálogo), comum aos três tipos. */
  treatment?: string | null
  formation: string | null
  weight_g: number | null
  weight_ct: number | null
  dimensions: string | null
  size_class: SizeClass | null
  /** Micromount (0206 do catálogo): marcação à parte lá; na loja continua sendo a classe 'micromount'. */
  is_micromount?: boolean
  quantity: number
  notes: string | null
  mineral_details: CatalogMineralDetails | null
  fossil_details: CatalogFossilDetails | null
  meteorite_details: CatalogMeteoriteDetails | null
  specimen_minerals: CatalogSpecimenMineral[]
  specimen_rocks: CatalogSpecimenRock[]
  fossil_species: CatalogFossilSpecies[]
}

interface CatalogSpecimenPrivate {
  price_brl: number | null
  price_usd?: number | null
  price_gross_brl: number | null
  price_gross_usd?: number | null
  /** R$ por US$ do preço líquido (PTAX da data de aquisição ou manual). */
  exchange_rate?: number | null
  exchange_rate_manual?: boolean | null
  previous_owner: string | null
  purchase_notes: string | null
  supplier_id?: string | null
  supplier_storefront_id?: string | null
  supplier_text?: string | null
  supplier_code?: string | null
  acquisition_date?: string | null
}

export interface ImportableSpecimen {
  id: string
  code_global: number | null
  type: CatalogSpecimenType
  displayName: string
  origin: string | null
  /** Nome da coleção de origem — só preenchido quando o dono tem 2+ coleções
   *  possuídas (o código "#000123" deixa de ser único entre elas). */
  collectionName: string | null
}

const LIST_SELECT = `id, code_global, type, name, origin, collection_id,
  mineral_details(species),
  fossil_details(display_name),
  fossil_species(name, popular_name),
  meteorite_details(name)`

/**
 * Specimens elegíveis: vivos, ainda "na coleção" (não marcados ex-coleção) e
 * que ainda não foram importados (nenhum `store_products` com o mesmo id —
 * como o produto nasce com o MESMO uuid do specimen, essa checagem é só um
 * `not.in`, sem precisar de coluna de vínculo nova em nenhum dos dois lados).
 */
export async function fetchImportableSpecimens(): Promise<ImportableSpecimen[]> {
  const { data: existing, error: existingError } = await supabase.from('store_products').select('id')
  if (existingError) throw existingError
  const alreadyImported = new Set((existing ?? []).map((p) => p.id as string))

  // Múltiplas coleções (0152 do catálogo): só coleções POSSUÍDAS entram — a
  // coleção de "vistos" guarda minerais que o dono não tem, nunca viram produto.
  const { data: owned, error: ownedError } = await supabase
    .from('collections')
    .select('id, name')
    .eq('kind', 'owned')
    .is('deleted_at', null)
  if (ownedError) throw new Error(`Falha ao buscar as coleções: ${ownedError.message}`)
  const ownedNames = new Map((owned ?? []).map((c) => [c.id as string, c.name as string]))
  const showCollection = ownedNames.size > 1

  const { data, error } = await supabase
    .from('specimens')
    .select(LIST_SELECT)
    .in('collection_id', [...ownedNames.keys()])
    .is('deleted_at', null)
    .eq('is_sold', false)
    .order('code_global', { ascending: true, nullsFirst: false })
  if (error) throw new Error(`Falha ao buscar a coleção: ${error.message}`)

  type Row = {
    id: string
    code_global: number | null
    type: CatalogSpecimenType
    name: string | null
    origin: string | null
    collection_id: string
    mineral_details: { species: string | null } | null
    fossil_details: { display_name: string | null } | null
    fossil_species: { name: string | null; popular_name: string | null }[]
    meteorite_details: { name: string | null } | null
  }

  return (data as unknown as Row[])
    .filter((s) => !alreadyImported.has(s.id))
    .map((s) => ({
      id: s.id,
      code_global: s.code_global,
      type: s.type,
      origin: s.origin,
      displayName: catalogDisplayName(s),
      collectionName: showCollection ? (ownedNames.get(s.collection_id) ?? null) : null,
    }))
}

/** Remove o prefixo decorativo do código, se houver ("#000123" → "000123"). */
function stripCodePrefix(value: string): string {
  return value.replace(/^[^0-9A-Za-z]+/, '')
}

/** Mesma normalização de `features/products/qr.ts` — maiúsculas, sem espaço
 *  nas pontas, sem prefixo decorativo. */
export function normalizeScannedValue(value: string): string {
  return stripCodePrefix(value.trim().toUpperCase())
}

const UUID_SHAPE = /^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/
export function isUuidLike(value: string): boolean {
  return UUID_SHAPE.test(value)
}

/**
 * Acha, na lista de specimens elegíveis já carregada pelo diálogo de
 * importação, o item correspondente a um valor escaneado/digitado — pelo
 * `id` puro primeiro (resolução local, sem ida ao servidor). Se não achar E
 * o valor tiver formato de uuid, tenta como um ALIAS de etiqueta impressa
 * depois (`specimen_qr_aliases`, mesmo mecanismo do catálogo pessoal) — aí
 * sim precisa de uma consulta, porque os aliases não vêm na lista leve do
 * diálogo. Devolve `null` também quando o specimen existe mas não está mais
 * elegível (já vendido/importado) — a UI trata isso como "não encontrado".
 */
export async function resolveScannedSpecimen(
  specimens: ImportableSpecimen[],
  value: string,
): Promise<ImportableSpecimen | null> {
  const needle = normalizeScannedValue(value)
  if (!needle) return null

  const direct = specimens.find((s) => s.id.toUpperCase() === needle)
  if (direct) return direct
  if (!isUuidLike(needle)) return null

  const { data } = await supabase.from('specimen_qr_aliases').select('specimen_id').eq('id', needle).maybeSingle()
  const specimenId = data?.specimen_id as string | undefined
  if (!specimenId) return null
  return specimens.find((s) => s.id === specimenId) ?? null
}

export function catalogDisplayName(s: {
  type: CatalogSpecimenType
  name: string | null
  mineral_details: { species: string | null } | null
  fossil_details: { display_name: string | null } | null
  fossil_species: { name: string | null; popular_name: string | null }[]
  meteorite_details: { name: string | null } | null
}): string {
  if (s.type === 'mineral') return s.mineral_details?.species || '(sem espécie)'
  if (s.type === 'fossil') {
    if (s.fossil_details?.display_name) return s.fossil_details.display_name
    const names = s.fossil_species.map((f) => f.name).filter((v): v is string => !!v)
    if (names.length > 0) return names.join(' + ')
    const popular = s.fossil_species.map((f) => f.popular_name).filter((v): v is string => !!v)
    return popular.join(' + ') || '(sem espécie)'
  }
  if (s.type === 'other') return s.name || '(sem nome)'
  return s.meteorite_details?.name || '(sem nome)'
}

const FULL_SELECT = `id, code_global, parent_id, lot_suffix, is_lot_summary, deleted_at, type, name, subtype, custom_fields, origin_country, origin_state, origin, origin_short, treatment,
  formation, weight_g, weight_ct, dimensions, size_class, is_micromount, quantity, notes,
  mineral_details(*),
  fossil_details(*),
  meteorite_details(*),
  specimen_minerals(*),
  specimen_rocks(*),
  fossil_species(*)`

async function fetchCatalogSpecimen(id: string): Promise<CatalogSpecimenFull> {
  const { data, error } = await supabase.from('specimens').select(FULL_SELECT).eq('id', id).single()
  if (error) throw new Error(`Falha ao carregar o espécime: ${error.message}`)
  return data as unknown as CatalogSpecimenFull
}

async function fetchCatalogPrivate(id: string): Promise<CatalogSpecimenPrivate | null> {
  const { data, error } = await supabase
    .from('specimen_private')
    .select(
      'price_brl, price_usd, price_gross_brl, price_gross_usd, exchange_rate, exchange_rate_manual, previous_owner, purchase_notes, supplier_id, supplier_storefront_id, supplier_text, supplier_code, acquisition_date',
    )
    .eq('specimen_id', id)
    .maybeSingle()
  if (error) return null // Dado privado é um extra (custo/procedência) — a importação não pode falhar por causa dele.
  return data
}

async function fetchCatalogMedia(specimenId: string): Promise<CatalogMedia[]> {
  const { data, error } = await supabase
    .from('media')
    .select('id, kind, storage_path, is_cover, sort_order')
    .eq('specimen_id', specimenId)
    .is('deleted_at', null)
    .order('sort_order')
  if (error) throw new Error(`Falha ao listar mídia do espécime: ${error.message}`)
  return data as unknown as CatalogMedia[]
}

async function fetchCatalogYoutubeVideos(specimenId: string): Promise<CatalogYoutubeVideo[]> {
  const { data, error } = await supabase
    .from('specimen_youtube_videos')
    .select('id, youtube_id, title, sort_order')
    .eq('specimen_id', specimenId)
    .is('deleted_at', null)
    .order('sort_order')
  if (error) throw new Error(`Falha ao listar vídeos do espécime: ${error.message}`)
  return data as unknown as CatalogYoutubeVideo[]
}

/** Linhas "Rótulo: valor" pra dados que o schema mais enxuto da loja não tem
 *  campo próprio — em vez de perder silenciosamente, viram um bloco de texto
 *  ao final das notas do produto. */
function buildAppendix(lines: [string, string | number | boolean | null | undefined][]): string {
  const rows = lines.filter(([, v]) => v != null && v !== '').map(([label, v]) => `${label}: ${v}`)
  return rows.join('\n')
}

function joinNotes(base: string | null, appendix: string): string | null {
  if (!appendix) return base
  const header = '— Dados importados da coleção —'
  return base ? `${base}\n\n${header}\n${appendix}` : `${header}\n${appendix}`
}

function mapToProductInput(s: CatalogSpecimenFull, priv: CatalogSpecimenPrivate | null): StoreProductInput {
  let kind: StoreItemKind
  let name: string
  let speciesOrType: string | null = null
  let isGem = false
  let cutType: string | null = null
  let gemShape: string | null = null
  let gemCutStyle: string | null = null
  let cutName: string | null = null
  let weightCt: number | null = null
  const extra: [string, string | number | boolean | null | undefined][] = []

  let metClass: string | null = null
  let metTypeGroup: string | null = null
  let metGroup: string | null = null
  let metType: string | null = null
  let metStructure: string | null = null
  let metMaterial: string | null = null
  let metShock: string | null = null
  let metWeathering: string | null = null
  let metTotalMass: string | null = null
  let metCategory: string | null = null
  let metAge: string | null = null
  let metFallObserved: string | null = null
  let metFallDate: string | null = null
  let metFoundDate: string | null = null
  let metLargestFragment: string | null = null
  let metLargestFragmentDimensions: string | null = null
  let metCrustFusion: string | null = null
  let metWeatheringSpecimen: string | null = null
  let metAcidEtched: string | null = null
  let metParentBody: string | null = null
  let metMagnetism: string | null = null
  let metIndividualFragment: string | null = null
  let metEndCut: string | null = null
  let metChondrulesVisible: string | null = null
  let metMetalMatrixVisible: string | null = null
  let metOlivineVisible: string | null = null
  let metPolished: string | null = null
  let metCutSliced: string | null = null
  let metPolishedWindow: string | null = null

  let color: string | null = null
  let colorSecondary: string | null = null
  let specialProperties: string | null = null
  let uvColor: string | null = null
  let iridescenceColor: string | null = null
  let playOfColor: string | null = null

  if (s.type === 'mineral') {
    const md = s.mineral_details
    // "Gema" não é mais um `kind` à parte na loja — vira `is_gem` na mesma
    // linha, igual ao catálogo pessoal (checkbox, não tipo). Ver migration
    // 0018_gem_as_mineral_property.sql.
    kind = 'mineral'
    speciesOrType = md?.species ?? null
    name = md?.species || s.specimen_minerals[0]?.name || '(sem espécie)'
    color = md?.color ?? null
    colorSecondary = md?.color_secondary ?? null
    specialProperties = md?.special_properties ?? null
    uvColor = md?.uv_color ?? null
    iridescenceColor = md?.iridescence_color ?? null
    playOfColor = md?.play_of_color ?? null
    if (md?.is_gem) {
      isGem = true
      cutType = md.cut_type || null
      gemShape = md.gem_shape || null
      gemCutStyle = md.gem_cut_style || null
      cutName = md.cut_name || null
      weightCt = s.weight_ct
    }
  } else if (s.type === 'fossil') {
    kind = 'fossil'
    name = s.fossil_details?.display_name || s.fossil_species.map((f) => f.name).filter(Boolean).join(' + ') || '(sem espécie)'
    speciesOrType = s.fossil_species[0]?.name ?? null
    // Integridade/dimensões por espécie: colunas próprias desde a 0041 (ver copyFossilSpecies).
  } else if (s.type === 'other') {
    // Tipo "Outro" (0182 do catálogo): nome → nome do produto, subtipo → espécie/tipo, atributos livres iguais.
    kind = 'other'
    name = s.name || '(sem nome)'
    speciesOrType = s.subtype ?? null
  } else {
    kind = 'meteorite'
    const md = s.meteorite_details
    name = md?.name || '(sem nome)'
    metClass = md?.classification ?? null
    // Legado (Grupo+Tipo juntos) preservado; Grupo e Tipo também vão pras
    // colunas próprias novas (migration 0019), pra bater com o formulário atual.
    metTypeGroup = [md?.group_name, md?.type_name].filter(Boolean).join(' / ') || null
    metGroup = md?.group_name ?? null
    metType = md?.type_name ?? null
    metStructure = md?.structure ?? null
    metMaterial = md?.material ?? null
    metShock = md?.shock ?? null
    metWeathering = md?.weathering ?? null
    metTotalMass = md?.total_mass ?? null
    metCategory = md?.category ?? null
    metAge = md?.age ?? null
    metFallObserved = md?.fall_observed == null ? null : md.fall_observed ? 'Sim' : 'Não'
    metFallDate = md?.fall_date ?? null
    metFoundDate = md?.found_date ?? null
    metLargestFragment = md?.largest_fragment ?? null
    metLargestFragmentDimensions = md?.largest_fragment_dimensions ?? null
    metCrustFusion = md?.crust_fusion ?? null
    metWeatheringSpecimen = md?.weathering_specimen ?? null
    metAcidEtched = md?.acid_etched ?? null
    metMagnetism = md?.magnetism ?? null
    metIndividualFragment = md?.individual_fragment ?? null
    metEndCut = md?.end_cut ?? null
    metChondrulesVisible = md?.chondrules_visible ?? null
    metMetalMatrixVisible = md?.metal_matrix_visible ?? null
    metOlivineVisible = md?.olivine_visible ?? null
    metPolished = md?.polished ?? null
    metCutSliced = md?.cut_sliced ?? null
    metPolishedWindow = md?.polished_window ?? null
    // Impactito (não é meteorito) não tem corpo de origem.
    metParentBody = md?.category === 'Impactito' ? null : (md?.parent_body ?? null)
  }

  if (priv?.purchase_notes) extra.push(['Notas de compra', priv.purchase_notes])

  // Custo: o preço líquido (price_brl) tem prioridade; sem ele, o bruto. O par em
  // US$ segue a mesma escolha, para R$ e US$ nunca virem de preços diferentes.
  // O câmbio (exchange_rate) é do preço LÍQUIDO — o bruto em US$ é sempre manual.
  const useNet = priv?.price_brl != null
  const costPrice = priv?.price_brl ?? priv?.price_gross_brl ?? null
  const costUsd = useNet ? (priv?.price_usd ?? null) : (priv?.price_gross_usd ?? null)
  const costRate = useNet ? (priv?.exchange_rate ?? null) : null
  const costRateManual = useNet ? Boolean(priv?.exchange_rate_manual) : costUsd != null
  // O preço bruto também vem como está (0041), mesmo quando virou o custo por falta do líquido.
  const fd = s.type === 'fossil' ? s.fossil_details : null

  return {
    name,
    kind,
    species_or_type: speciesOrType,
    // SKU não vem mais do catálogo pessoal (coluna removida de lá,
    // migration 0130 — nunca foi usada de fato) — é gerado depois, em
    // `importSpecimenToStore`, com o mesmo autofill do formulário
    // (`suggestSku`, ver skuPrefixes.ts).
    cost_price: costPrice,
    cost_usd: costUsd,
    cost_exchange_rate: costRate,
    cost_exchange_rate_manual: costRateManual,
    cost_gross_price: priv?.price_gross_brl ?? null,
    cost_gross_usd: priv?.price_gross_usd ?? null,
    custom_fields: s.type === 'other' && s.custom_fields?.length ? s.custom_fields : null,
    geological_time_id: fd?.geological_time_id ?? null,
    geological_time_end_id: fd?.geological_time_end_id ?? null,
    fossil_age: fd?.age ?? null,
    sale_price: 0,
    stock_quantity: s.quantity,
    is_lot: s.is_lot_summary,
    is_lot_summary: s.is_lot_summary,
    notes: joinNotes(s.notes, buildAppendix(extra)),

    origin_country: s.origin_country,
    origin_state: s.origin_state,
    origin: s.origin,
    origin_short: s.origin_short,
    // Origem fiscal ≠ origem geológica: só sugere o código 0 (nacional) quando
    // o item é do Brasil. Fora do Brasil depende de como foi adquirido
    // (1 importação direta, 2 mercado interno) — fica em branco pro dono escolher.
    tax_origin: s.origin_country === 'BR' ? 0 : null,
    weight_g: s.weight_g,
    dimensions: s.dimensions,
    size_class: s.is_micromount ? 'micromount' : s.size_class,

    color,
    color_secondary: colorSecondary,
    special_properties: specialProperties,
    uv_color: uvColor,
    iridescence_color: iridescenceColor,
    play_of_color: playOfColor,

    is_gem: isGem,
    cut_type: cutType,
    gem_shape: gemShape,
    gem_cut_style: gemCutStyle,
    cut_name: cutName,
    // Tratamento: coluna geral de specimens (0194); `gem_treatment` antigo só como fallback.
    treatment: s.treatment || s.mineral_details?.gem_treatment || null,
    crystal_features: s.type === 'mineral' ? (s.mineral_details?.crystal_features ?? null) : null,
    phosphorescence_color: s.type === 'mineral' ? (s.mineral_details?.phosphorescence_color ?? null) : null,
    fossil_restoration: s.type === 'fossil' ? (s.fossil_details?.restoration ?? null) : null,
    fossil_host_rock: s.type === 'fossil' ? (s.fossil_details?.host_rock ?? null) : null,
    supplier_id: priv?.supplier_id ?? null,
    supplier_storefront_id: priv?.supplier_id ? (priv?.supplier_storefront_id ?? null) : null,
    supplier_text: priv?.supplier_id ? null : (priv?.supplier_text ?? null),
    supplier_code: priv?.supplier_code ?? null,
    acquisition_date: priv?.acquisition_date ?? null,
    weight_ct: weightCt,

    met_class: metClass,
    met_type_group: metTypeGroup,
    met_group: metGroup,
    met_type: metType,
    met_structure: metStructure,
    met_material: metMaterial,
    met_shock: metShock,
    met_weathering: metWeathering,
    met_total_mass: metTotalMass,
    met_category: metCategory,
    met_age: metAge,
    met_fall_observed: metFallObserved,
    met_fall_date: metFallDate,
    met_found_date: metFoundDate,
    met_largest_fragment: metLargestFragment,
    met_largest_fragment_dimensions: metLargestFragmentDimensions,
    met_crust_fusion: metCrustFusion,
    met_weathering_specimen: metWeatheringSpecimen,
    met_acid_etched: metAcidEtched,
    met_magnetism: metMagnetism,
    met_individual_fragment: metIndividualFragment,
    met_end_cut: metEndCut,
    met_chondrules_visible: metChondrulesVisible,
    met_metal_matrix_visible: metMetalMatrixVisible,
    met_olivine_visible: metOlivineVisible,
    met_polished: metPolished,
    met_cut_sliced: metCutSliced,
    met_polished_window: metPolishedWindow,
    met_parent_body: metParentBody,
  }
}

async function copyMinerals(productId: string, minerals: CatalogSpecimenMineral[]): Promise<void> {
  for (const m of minerals) {
    await addProductMineral(
      productId,
      {
        name: m.name,
        mineral_reference_id: m.mineral_reference_id,
        formula: m.formula,
        formula_name: m.formula_name,
        mineral_class: m.mineral_class,
        group_name: m.group_name,
        hardness: m.hardness,
        tenacity: m.tenacity,
        cleavage: m.cleavage,
        fracture: m.fracture,
        streak: m.streak,
        density: m.density,
        crystal_system: m.crystal_system,
        luster: m.luster,
        transparency: m.transparency,
        refractive_index: m.refractive_index,
        color_cause: m.color_cause,
        chromophore: m.chromophore,
        role: m.role ?? null,
        is_main: m.is_main === true,
        auto_fields: m.auto_fields,
      },
      m.sort_order,
    )
  }
}

/** Rochas da amostra (0032): copiadas como estão (chaves de vocabulário idênticas às do catálogo). Meteorito só na categoria Impactito. */
async function copyRocks(productId: string, s: CatalogSpecimenFull): Promise<void> {
  const rocks = s.specimen_rocks ?? []
  if (rocks.length === 0) return
  if (!rocksSectionApplies(s.type as StoreItemKind, s.meteorite_details?.category)) return
  for (const r of rocks) {
    await addProductRock(
      productId,
      {
        name: r.name,
        rock_type: r.rock_type,
        subtype: r.subtype,
        grain_size: r.grain_size,
        texture: r.texture,
        structure: r.structure,
        color_index: r.color_index,
        hcl_reaction: r.hcl_reaction,
        role: r.role,
        protolith: r.protolith,
        cement: r.cement,
        grain_roundness: r.grain_roundness,
        crater: r.crater,
        notes: r.notes,
      },
      r.sort_order,
    )
  }
}

async function copyFossilSpecies(productId: string, s: CatalogSpecimenFull): Promise<void> {
  for (const f of s.fossil_species) {
    await addFossilSpecies(
      productId,
      {
        name: f.name,
        popular_name: f.popular_name,
        kingdom: f.kingdom,
        phylum: f.phylum,
        taxon_class: f.taxon_class,
        taxon_order: f.taxon_order,
        family: f.family,
        clades: f.clades,
        taxon_type: f.taxon_type,
        integrity: f.integrity,
        specimen_dimensions: f.specimen_dimensions,
        formation: s.formation,
        period_era: s.fossil_details?.period_era ?? null,
        age: s.fossil_details?.age ?? null,
        item_count: f.quantity,
      },
      f.sort_order,
    )
  }
}

/**
 * REFERENCIA cada foto/vídeo do specimen no bucket R2 "media" do catálogo
 * pessoal — insere `store_product_media` com `bucket: 'media'` e o MESMO
 * `storage_path`, sem baixar nem subir nada (migration 0017). O objeto
 * continua pertencendo ao catálogo pessoal: a loja só lê (mesmo projeto
 * Supabase, mesma conta, RLS por `owner_id` já libera a leitura); apagar
 * essa linha aqui (`deleteProductMedia`) nunca apaga o arquivo original —
 * ver o guard em `products/api.ts`. Isto substitui uma primeira versão desta
 * função que baixava do R2 do catálogo e reenviava pro Storage Supabase da
 * loja — só existia porque a loja ainda não falava com R2; agora que fala
 * (mesma Edge Function `r2-storage`, bucket "store" liberado), referenciar
 * é sempre possível.
 */
async function copySpecimenMedia(productId: string, specimenId: string): Promise<void> {
  const mediaRows = await fetchCatalogMedia(specimenId)
  if (mediaRows.length === 0) return

  const rows = mediaRows.map((m) => ({
    product_id: productId,
    kind: m.kind,
    bucket: 'media' as const,
    storage_path: m.storage_path,
    is_cover: m.is_cover,
    sort_order: m.sort_order,
  }))
  const { error } = await supabase.from('store_product_media').insert(rows)
  if (error) throw new Error(`Falha ao referenciar mídia do catálogo pessoal: ${error.message}`)
  markProductsChanged({ covers: true })
}

async function copyYoutubeVideos(productId: string, specimenId: string): Promise<void> {
  const videos = await fetchCatalogYoutubeVideos(specimenId)
  for (const v of videos) await addYoutubeVideo(productId, v.youtube_id, v.title, v.sort_order)
}

/** Etiquetas QR extras já impressas e vinculadas ao specimen no catálogo
 *  pessoal (`specimen_qr_aliases`) — o produto novo nasce com o MESMO uuid
 *  do specimen (ver comentário no topo do arquivo), então basta recriar cada
 *  alias com o MESMO id, apontando pro produto: a etiqueta física impressa
 *  antes da transferência continua resolvendo sem reimpressão. */
async function fetchCatalogQrAliases(specimenId: string): Promise<string[]> {
  const { data, error } = await supabase.from('specimen_qr_aliases').select('id').eq('specimen_id', specimenId)
  if (error) throw new Error(`Falha ao listar etiquetas QR do espécime: ${error.message}`)
  return (data ?? []).map((r) => r.id as string)
}

async function copyQrAliases(productId: string, specimenId: string): Promise<void> {
  const aliasIds = await fetchCatalogQrAliases(specimenId)
  for (const aliasId of aliasIds) await linkQrAlias(productId, aliasId)
}

async function markSpecimenSold(specimenId: string): Promise<void> {
  const { error } = await supabase.from('specimens').update({ is_sold: true }).eq('id', specimenId)
  if (error) throw new Error(`Produto criado, mas falhou ao marcar o espécime como indisponível na coleção: ${error.message}`)
}

/** SKU gerado com o mesmo autofill do formulário (tipo/espécie/gema → prefixo →
 *  próximo número). Busca os prefixos a cada chamada porque a importação roda em
 *  sequência e cada item precisa enxergar o SKU recém-criado pelo anterior. */
async function nextImportSku(specimen: CatalogSpecimenFull, input: StoreProductInput): Promise<string> {
  const species =
    input.kind === 'mineral'
      ? specimen.specimen_minerals[0]?.name ?? null
      : input.kind === 'fossil'
        ? specimen.fossil_species[0]?.name ?? null
        : null
  const prefixes = await fetchSkuPrefixes()
  return suggestSku(input.kind as StoreItemKind, species, Boolean(input.is_gem), prefixes)
}

/**
 * Garante na loja o lote de origem de uma peça e devolve o id dele (o mesmo da
 * coleção). `null` quando o lote não existe mais lá. Sub-lote cria antes o lote
 * de cima.
 *
 * O lote criado aqui só agrupa as peças: sem estoque (não é vendável) e sem
 * custo nem peso, que ficam nas peças — o valor e o peso do lote na coleção
 * incluem as peças que não vieram para a loja. Ele NÃO é marcado `is_sold`.
 * Etiquetas QR e vídeos ficam só na coleção.
 */
async function ensureStoreLot(lotId: string, seen: Set<string>): Promise<string | null> {
  if (seen.has(lotId)) return null // ciclo em dado antigo
  seen.add(lotId)

  const { data: existing, error } = await supabase
    .from('store_products')
    .select('id, is_lot, deleted_at')
    .eq('id', lotId)
    .maybeSingle()
  if (error) throw new Error(`Falha ao procurar o lote na loja: ${error.message}`)
  if (existing) {
    if (existing.deleted_at) throw new Error('O lote desta peça está na lixeira da loja. Restaure o lote e importe novamente.')
    // Lote importado inteiro antes, sem a marcação.
    if (!existing.is_lot) await updateProduct(lotId, { is_lot: true, is_lot_summary: true })
    return lotId
  }

  const [lot, priv] = await Promise.all([fetchCatalogSpecimen(lotId), fetchCatalogPrivate(lotId)])
  if (lot.deleted_at) return null
  const parentId = lot.parent_id ? await ensureStoreLot(lot.parent_id, seen) : null

  const input = mapToProductInput(lot, priv)
  // Lote sem espécie ou nome (comum: lote misto) é identificado pelo código.
  if (input.name.startsWith('(sem ')) {
    input.name = lot.code_global != null ? `Lote #${String(lot.code_global).padStart(6, '0')}` : 'Lote'
  }
  await createProduct({
    ...input,
    id: lot.id,
    sku: await nextImportSku(lot, input),
    parent_id: parentId,
    lot_suffix: parentId ? lot.lot_suffix : null,
    is_lot: true,
    is_lot_summary: true,
    stock_quantity: 0,
    cost_price: null,
    cost_usd: null,
    cost_exchange_rate: null,
    cost_exchange_rate_manual: false,
    cost_gross_price: null,
    cost_gross_usd: null,
    weight_g: null,
    weight_ct: null,
    ecommerce_published: false,
  })
  await copyMinerals(lot.id, lot.specimen_minerals)
  await copyRocks(lot.id, lot)
  await copyFossilSpecies(lot.id, lot)
  await copySpecimenMedia(lot.id, lot.id)
  await copyProvenance(lot.id, priv)
  if (priv?.supplier_id) await ensureSupplierInStore(priv.supplier_id)
  return lot.id
}

async function hasLotPieces(specimenId: string): Promise<boolean> {
  const { count, error } = await supabase
    .from('specimens')
    .select('id', { count: 'exact', head: true })
    .eq('parent_id', specimenId)
    .is('deleted_at', null)
  if (error) throw new Error(`Falha ao conferir as peças do lote: ${error.message}`)
  return (count ?? 0) > 0
}

/**
 * Importa um specimen da coleção pessoal como produto novo da loja. O
 * produto nasce com o MESMO id do specimen (mantém o vínculo/etiqueta QR sem
 * FK solta — ver comentário no topo do arquivo) e o specimen de origem é
 * marcado `is_sold = true` (nunca apagado — some da listagem padrão da
 * coleção, mas continua existindo e pode voltar a `is_sold = false` à mão se
 * um dia o dono decidir trazer o item de volta pra coleção). Peça de lote leva
 * junto o vínculo com o lote (`ensureStoreLot`). Lote COM peças entra só como
 * agrupador e continua na coleção; lote sem peças é um item como outro.
 */
export async function importSpecimenToStore(specimenId: string): Promise<void> {
  // `ensureStoreLot` não repete o que já existe: tanto faz a ordem entre o lote
  // e as peças dele na mesma seleção.
  if (await hasLotPieces(specimenId)) {
    await ensureStoreLot(specimenId, new Set())
    return
  }

  const [specimen, priv] = await Promise.all([fetchCatalogSpecimen(specimenId), fetchCatalogPrivate(specimenId)])
  const input = mapToProductInput(specimen, priv)

  // O lote vem antes do SKU da peça: ele também consome um número.
  const lotId = specimen.parent_id ? await ensureStoreLot(specimen.parent_id, new Set([specimen.id])) : null
  input.parent_id = lotId
  input.lot_suffix = lotId ? specimen.lot_suffix : null
  input.sku = await nextImportSku(specimen, input)

  await createProduct({ ...input, id: specimen.id })
  await copyMinerals(specimen.id, specimen.specimen_minerals)
  await copyRocks(specimen.id, specimen)
  await copyFossilSpecies(specimen.id, specimen)
  await copySpecimenMedia(specimen.id, specimen.id)
  await copyYoutubeVideos(specimen.id, specimen.id)
  await copyQrAliases(specimen.id, specimen.id)
  await copyProvenance(specimen.id, priv)
  if (priv?.supplier_id) await ensureSupplierInStore(priv.supplier_id)
  await markSpecimenSold(specimen.id)
}

/**
 * Procedência (0036): ex-donos de `specimen_provenance` (só o lado "before",
 * 0195/0196 do catálogo) viram `store_product_provenance` na mesma ordem. Sem
 * nenhuma linha estruturada, o texto antigo `previous_owner` vira um ex-dono.
 */
async function copyProvenance(productId: string, priv: CatalogSpecimenPrivate | null): Promise<void> {
  const { data, error } = await supabase
    .from('specimen_provenance')
    .select('name, party_id, acquired_on, acquired_precision, acquired_approx, notes, sort_order')
    .eq('specimen_id', productId)
    .eq('direction', 'before')
    .order('sort_order')
  if (error) throw new Error(`Falha ao ler a procedência do espécime: ${error.message}`)
  const rows = (data ?? []).map((r, i) => ({ ...r, product_id: productId, sort_order: i }))
  if (rows.length === 0 && priv?.previous_owner?.trim()) {
    rows.push({
      name: priv.previous_owner.trim(),
      party_id: null,
      acquired_on: null,
      acquired_precision: null,
      acquired_approx: false,
      notes: null,
      sort_order: 0,
      product_id: productId,
    })
  }
  if (rows.length === 0) return
  const { error: insertError } = await supabase.from('store_product_provenance').insert(rows)
  if (insertError) throw new Error(`Falha ao copiar a procedência: ${insertError.message}`)
}

/** O fornecedor do item passa a valer na loja também — senão o seletor do produto (só `in_store`) não o mostraria. */
async function ensureSupplierInStore(supplierId: string): Promise<void> {
  await supabase.from('suppliers').update({ in_store: true, is_supplier: true }).eq('id', supplierId).eq('in_store', false)
}
