import { useCallback, useMemo } from 'react'
import { useLocalChoice, useLocalString } from '../../lib/useLocalString'
import { useLocalToggle } from '../../lib/useLocalToggle'
import { ITEM_KIND_LABELS, type StoreItemKind } from '../../types/db'

/**
 * Preferências da loja em Configurações. Ficam no `localStorage` do
 * dispositivo (a loja não tem tabela de preferências do usuário; o catálogo
 * grava as dele em `user_settings`). Chaves com prefixo `tt_loja_` pelo mesmo
 * motivo de `lib/theme.ts`: os dois apps podem ser servidos na mesma origem.
 */

// ----- Cartão da grade de produtos -----

export const CARD_MODES = ['full', 'name', 'photo'] as const
export type CardMode = (typeof CARD_MODES)[number]

export const CARD_PHOTO_FORMATS = ['square', 'portrait'] as const
export type CardPhotoFormat = (typeof CARD_PHOTO_FORMATS)[number]

export const useCardMode = () => useLocalChoice<CardMode>('tt_loja_card_mode', 'full', CARD_MODES)
export const useCardPhotoFormat = () =>
  useLocalChoice<CardPhotoFormat>('tt_loja_card_photo_format', 'square', CARD_PHOTO_FORMATS)
/** No cartão só com foto, mostra o nome sobre a imagem ao passar o mouse. */
export const useCardHoverName = () => useLocalToggle('tt_loja_card_hover_name', false)

// ----- Tipos de item -----

export const ALL_ITEM_KINDS = Object.keys(ITEM_KIND_LABELS) as StoreItemKind[]

/**
 * Tipos habilitados (lista, filtro e formulário). Sem preferência gravada, ou
 * com valor inválido, valem todos; nunca devolve uma lista vazia.
 */
export function useEnabledKinds() {
  const [raw, setRaw] = useLocalString('tt_loja_enabled_kinds', '')
  const enabled = useMemo(() => {
    const parsed = ALL_ITEM_KINDS.filter((kind) => raw.split(',').includes(kind))
    return raw === '' || parsed.length === 0 ? ALL_ITEM_KINDS : parsed
  }, [raw])
  const set = useCallback(
    (next: StoreItemKind[]) => {
      const ordered = ALL_ITEM_KINDS.filter((kind) => next.includes(kind))
      // Todos habilitados é o estado "sem preferência" — evita gravar a lista inteira.
      setRaw(ordered.length === 0 || ordered.length === ALL_ITEM_KINDS.length ? '' : ordered.join(','))
    },
    [setRaw],
  )
  return [enabled, set] as const
}

/** Tipo sugerido ao criar um produto; se foi desabilitado depois, vale o primeiro habilitado. */
export function useDefaultKind(): StoreItemKind {
  const [enabled] = useEnabledKinds()
  const [stored] = useLocalChoice<StoreItemKind>('tt_loja_default_kind', 'mineral', ALL_ITEM_KINDS)
  return enabled.includes(stored) ? stored : enabled[0]
}

export const useStoredDefaultKind = () =>
  useLocalChoice<StoreItemKind>('tt_loja_default_kind', 'mineral', ALL_ITEM_KINDS)

/**
 * Enviar vídeos sem a trilha de áudio (padrão ligado, como no catálogo). Com a
 * opção ligada, o envio pergunta quais vídeos do lote mantêm o som.
 */
export const useStripVideoAudio = () => useLocalToggle('tt_loja_strip_video_audio', true)

/** Sugerir o SKU sozinho ao criar um produto (padrão ligado, o comportamento de sempre). */
export const useSkuAuto = () => useLocalToggle('tt_loja_sku_auto', true)
