import { getTouchUiPreference, setTouchUiPreference } from '../../../lib/device'
import { useTouchUi } from '../../../lib/useTouchUi'
import { CheckboxCard, OptionGroup, SettingCard } from '../../../components/SettingsUi'
import {
  CARD_MODES,
  CARD_PHOTO_FORMATS,
  useCardHoverName,
  useCardMode,
  useCardPhotoFormat,
  type CardMode,
  type CardPhotoFormat,
} from '../prefs'

const TOUCH_UI_LABELS = { auto: 'Automática', on: 'Ativada', off: 'Desativada' } as const
const CARD_MODE_LABELS: Record<CardMode, string> = { full: 'Completo', name: 'Foto e nome', photo: 'Só foto' }
const PHOTO_FORMAT_LABELS: Record<CardPhotoFormat, string> = { square: 'Quadrada', portrait: 'Retrato' }

/** Como a lista de produtos é desenhada: interface de toque, cartão da grade e formato da foto. */
export function DisplayTab() {
  // Também por dispositivo: a detecção automática pode errar num tablet em
  // "site para computador" (ver `lib/device.ts`).
  const touchUi = useTouchUi()
  const touchPref = getTouchUiPreference()
  const [cardMode, setCardMode] = useCardMode()
  const [photoFormat, setPhotoFormat] = useCardPhotoFormat()
  const [hoverName, setHoverName] = useCardHoverName()

  return (
    <>
      <SettingCard
        label="Interface de toque neste dispositivo"
        description={
          <>
            Ativa a barra de edição por toque na planilha, o gesto de puxar para atualizar e mantém visíveis os botões
            que só apareciam ao passar o mouse.{' '}
            {touchPref === 'auto'
              ? 'Automática detecta aparelhos de toque sem mouse. Se o tablet usa o site para computador e os recursos não aparecem, selecione Ativada. '
              : ''}
            Estado atual: {touchUi ? 'ativada' : 'desativada'}.
          </>
        }
      >
        <OptionGroup
          columns={3}
          value={touchPref}
          onChange={setTouchUiPreference}
          options={(['auto', 'on', 'off'] as const).map((value) => ({ value, label: TOUCH_UI_LABELS[value] }))}
        />
      </SettingCard>

      <SettingCard label="Cartão da grade" description="O que cada produto mostra na visualização em grade.">
        <OptionGroup
          columns={3}
          value={cardMode}
          onChange={setCardMode}
          options={CARD_MODES.map((value) => ({ value, label: CARD_MODE_LABELS[value] }))}
        />
        {cardMode === 'photo' && (
          <div className="mt-2">
            <CheckboxCard
              compact
              checked={hoverName}
              onChange={setHoverName}
              label="Mostrar o nome sobre a foto"
              description="Exibe o nome do produto na base da imagem ao passar o mouse. Em aparelhos de toque, o nome fica sempre visível."
            />
          </div>
        )}
      </SettingCard>

      <SettingCard label="Formato da foto" description="Proporção da imagem de capa nos cartões da grade.">
        <OptionGroup
          value={photoFormat}
          onChange={setPhotoFormat}
          options={CARD_PHOTO_FORMATS.map((value) => ({ value, label: PHOTO_FORMAT_LABELS[value] }))}
        />
      </SettingCard>
    </>
  )
}
