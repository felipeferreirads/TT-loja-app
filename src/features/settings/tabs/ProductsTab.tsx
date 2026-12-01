import { Link } from 'react-router-dom'
import { Checkbox } from '../../../components/Checkbox'
import { CheckboxCard, OptionGroup, SettingCard } from '../../../components/SettingsUi'
import { ITEM_KIND_LABELS } from '../../../types/db'
import { ALL_ITEM_KINDS, useEnabledKinds, useSkuAuto, useStoredDefaultKind, useStripVideoAudio } from '../prefs'

/** Regras de criação de produto: tipos disponíveis, tipo sugerido e SKU automático. */
export function ProductsTab() {
  const [enabledKinds, setEnabledKinds] = useEnabledKinds()
  const [storedDefault, setStoredDefault] = useStoredDefaultKind()
  const [skuAuto, setSkuAuto] = useSkuAuto()
  const [stripVideoAudio, setStripVideoAudio] = useStripVideoAudio()

  // Nunca deixa desmarcar o último tipo: sem nenhum tipo, o formulário não teria o que oferecer.
  const toggleKind = (kind: (typeof ALL_ITEM_KINDS)[number], checked: boolean) => {
    const next = checked ? [...enabledKinds, kind] : enabledKinds.filter((k) => k !== kind)
    if (next.length === 0) return
    setEnabledKinds(next)
    // O tipo sugerido não pode ficar apontando para um tipo que acabou de ser desabilitado.
    if (!next.includes(storedDefault)) setStoredDefault(next[0])
  }

  return (
    <>
      <SettingCard
        label="Tipos de item habilitados"
        description="Tipos oferecidos no formulário e no filtro da lista. Produtos de um tipo desabilitado continuam acessíveis."
      >
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {ALL_ITEM_KINDS.map((kind) => (
            <Checkbox
              key={kind}
              variant="card"
              checked={enabledKinds.includes(kind)}
              onChange={(checked) => toggleKind(kind, checked)}
            >
              {ITEM_KIND_LABELS[kind]}
            </Checkbox>
          ))}
        </div>
      </SettingCard>

      <SettingCard label="Tipo sugerido ao criar" description="Tipo pré-selecionado ao cadastrar um novo produto.">
        <OptionGroup
          columns={3}
          value={enabledKinds.includes(storedDefault) ? storedDefault : enabledKinds[0]}
          onChange={setStoredDefault}
          options={enabledKinds.map((kind) => ({ value: kind, label: ITEM_KIND_LABELS[kind] }))}
        />
      </SettingCard>

      <CheckboxCard
        checked={skuAuto}
        onChange={setSkuAuto}
        label="Sugerir o SKU automaticamente"
        description="Ao criar um produto, o SKU é preenchido pelo prefixo do tipo ou da espécie e pelo próximo número livre. Editar o campo à mão interrompe a sugestão."
      />

      <CheckboxCard
        checked={stripVideoAudio}
        onChange={setStripVideoAudio}
        label="Remover o áudio dos vídeos"
        description="Os vídeos são enviados sem a trilha de áudio, evitando que uma conversa de fundo seja reproduzida. Ao enviar, é possível marcar os vídeos que devem manter o som. Os metadados das fotos não são alterados por esta opção."
      />

      <p className="px-1 text-xs leading-relaxed text-stone-500">
        Os prefixos de SKU por tipo e por espécie são definidos em{' '}
        <Link to="/empresa" className="link">
          Empresa
        </Link>
        .
      </p>
    </>
  )
}
