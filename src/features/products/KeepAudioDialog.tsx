import { useState } from 'react'
import { Checkbox } from '../../components/Checkbox'
import { VideoIcon } from '../../components/icons'

/**
 * Escolha, por vídeo, de manter a trilha de áudio no envio. Só aparece quando
 * a preferência "Remover o áudio dos vídeos" (Configurações → Produtos) está
 * ligada e o lote tem vídeo: o padrão é enviar sem áudio, e manter é sempre um
 * ato explícito. Mesmo diálogo do catálogo, com os textos em PT.
 */
export function KeepAudioDialog({
  videos,
  onCancel,
  onConfirm,
}: {
  /** Só os vídeos do lote: as fotos não passam por aqui. */
  videos: File[]
  onCancel: () => void
  /** Nomes dos vídeos que devem MANTER o áudio (pode ser vazio). */
  onConfirm: (keepAudioNames: Set<string>) => void
}) {
  const [keep, setKeep] = useState<Set<string>>(new Set())

  const toggle = (name: string) =>
    setKeep((current) => {
      const next = new Set(current)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onCancel}>
      <div
        className="flex max-h-[85vh] w-full max-w-md flex-col gap-3 rounded-xl bg-stone-900 p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-bold text-stone-100">
          {videos.length === 1 ? 'Enviar vídeo sem áudio' : `Enviar ${videos.length} vídeos sem áudio`}
        </h2>
        <p className="text-sm leading-relaxed text-stone-400">
          Pela configuração atual, os vídeos são enviados sem a trilha de áudio. Marque os que devem manter o som.
        </p>

        <ul className="flex flex-col gap-2 overflow-y-auto">
          {videos.map((video) => (
            <li key={video.name}>
              <Checkbox variant="card" checked={keep.has(video.name)} onChange={() => toggle(video.name)}>
                <span className="flex items-center gap-2">
                  <VideoIcon className="shrink-0 text-stone-500" />
                  <span className="min-w-0 flex-1 truncate text-stone-200" title={video.name}>
                    {video.name}
                  </span>
                  <span className="shrink-0 text-xs text-stone-500">{keep.has(video.name) ? 'com áudio' : 'sem áudio'}</span>
                </span>
              </Checkbox>
            </li>
          ))}
        </ul>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onCancel} className="btn-secondary">
            Cancelar
          </button>
          <button type="button" onClick={() => onConfirm(keep)} className="btn-primary">
            Enviar
          </button>
        </div>
      </div>
    </div>
  )
}
