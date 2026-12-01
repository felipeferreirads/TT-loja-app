import { useEffect, useState, type ChangeEvent } from 'react'
import type { StoreProductMedia } from '../../types/db'
import { fetchProductMedia, uploadProductMediaMany, deleteProductMedia } from './api'
import { mediaSignedUrl } from '../../lib/r2Storage'
import { useConfirm } from '../../components/DialogProvider'
import { FullscreenOverlay } from '../../components/FullscreenOverlay'
import { PhotoIcon, PlayIcon } from '../../components/icons'
import { useFileDrop, DROP_ACTIVE_CLASS } from '../../lib/useFileDrop'
import { isVideoFile } from '../../lib/videoAudio'
import { useVideoUploadGate } from './useVideoUploadGate'

/** Arquivo que aparece no cartão: foto = o próprio arquivo; vídeo = a miniatura, quando existe. */
const tilePath = (m: StoreProductMedia) => (m.kind === 'video' ? (m.thumb_path ?? m.storage_path) : m.storage_path)

export function ProductMediaGallery({ productId }: { productId: string }) {
  const [media, setMedia] = useState<StoreProductMedia[]>([])
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<'upload' | 'video' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [playing, setPlaying] = useState<{ title: string; url: string } | null>(null)
  const confirm = useConfirm()
  const { gate, dialog: audioDialog } = useVideoUploadGate()

  const load = () => {
    fetchProductMedia(productId)
      .then(async (items) => {
        setMedia(items)
        // Bucket é privado: cada arquivo precisa de uma URL assinada pra ser
        // exibido, e elas expiram — por isso resolvidas a cada carregamento.
        // Vídeo mostra só a miniatura aqui; o arquivo pesado é assinado ao tocar.
        const entries = await Promise.all(
          items.map(async (m) => [m.id, await mediaSignedUrl(m.bucket, tilePath(m)).catch(() => '')] as const),
        )
        setUrls(Object.fromEntries(entries))
      })
      .catch((err) => setError(err instanceof Error ? err.message : String(err)))
  }

  useEffect(load, [productId])

  const uploadFiles = async (files: File[]) => {
    if (files.length === 0) return
    setError(null)
    // Avisa sobre vídeo que não vai tocar e pergunta o áudio ANTES de gastar tempo enviando.
    const keepAudioNames = await gate(files)
    if (!keepAudioNames) return
    setBusy(files.some(isVideoFile) ? 'video' : 'upload')
    try {
      await uploadProductMediaMany(productId, files, { keepAudioNames })
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    void uploadFiles(files)
  }

  const { isDragging, dropProps } = useFileDrop({
    onFiles: (f) => void uploadFiles(f),
    accept: 'image/*,video/*',
    disabled: busy !== null,
  })

  const handleDelete = async (item: StoreProductMedia) => {
    if (!(await confirm('Apagar este arquivo? Essa ação não pode ser desfeita.', { danger: true }))) return
    await deleteProductMedia(item)
    load()
  }

  // Vídeo com cópia leve toca ela; o original pesado fica só para download.
  const play = async (item: StoreProductMedia) => {
    try {
      const url = await mediaSignedUrl(item.bucket, item.web_path ?? item.storage_path)
      setPlaying({ title: item.caption ?? 'Vídeo', url })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível abrir o vídeo.')
    }
  }

  return (
    <section
      {...dropProps}
      className={`space-y-3 rounded-lg border p-4 transition-colors ${isDragging ? DROP_ACTIVE_CLASS : 'border-stone-800'}`}
    >
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-medium text-stone-200">
          <span className="text-stone-400">
            <PhotoIcon />
          </span>
          Fotos e vídeos
        </h2>
        <label className="btn-secondary cursor-pointer">
          {busy === 'video' ? 'Processando vídeo…' : busy ? 'Enviando…' : 'Adicionar'}
          <input type="file" accept="image/*,video/*" multiple onChange={handleUpload} disabled={busy !== null} className="hidden" />
        </label>
      </div>

      {busy === 'video' && (
        <p className="text-xs leading-relaxed text-stone-500">
          O vídeo é convertido e otimizado antes do envio. Vídeos longos podem levar alguns minutos; mantenha esta tela aberta.
        </p>
      )}
      {error && <p className="text-sm text-red-400">{error}</p>}
      {media.length === 0 && <p className="text-sm text-stone-400">Nenhuma foto ou vídeo ainda.</p>}

      {media.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {media.map((m) => (
            <div key={m.id} className="group relative overflow-hidden rounded-lg border border-stone-800">
              {m.kind === 'video' ? (
                <button
                  type="button"
                  onClick={() => void play(m)}
                  aria-label="Reproduzir vídeo"
                  className="relative block aspect-square w-full bg-stone-900"
                >
                  {urls[m.id] &&
                    (m.thumb_path ? (
                      <img src={urls[m.id]} alt={m.caption ?? ''} className="h-full w-full object-cover" />
                    ) : (
                      // Vídeo anterior à miniatura: mostra o primeiro quadro, sem baixar o arquivo inteiro.
                      <video src={urls[m.id]} preload="metadata" muted playsInline className="h-full w-full object-cover" />
                    ))}
                  <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-4xl text-white/90 drop-shadow">
                    <PlayIcon />
                  </span>
                </button>
              ) : (
                <img src={urls[m.id]} alt={m.caption ?? ''} className="aspect-square w-full object-cover" />
              )}
              {m.kind === 'video' && m.has_audio === true && (
                <span className="pointer-events-none absolute bottom-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-xs text-stone-300">
                  Com áudio
                </span>
              )}
              {m.bucket === 'media' && (
                <span
                  title="Foto original da coleção pessoal — apagar aqui só remove o vínculo, não o arquivo"
                  className="absolute top-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-xs text-stone-300"
                >
                  Do catálogo
                </span>
              )}
              <button
                type="button"
                onClick={() => void handleDelete(m)}
                className="hit-expand absolute top-1 right-1 rounded bg-black/70 px-2 py-1 text-xs text-red-300 opacity-100 transition mouse:opacity-0 mouse:group-hover:opacity-100"
              >
                Apagar
              </button>
            </div>
          ))}
        </div>
      )}

      {playing && (
        <FullscreenOverlay title={playing.title} closeLabel="Fechar" onClose={() => setPlaying(null)} bodyClassName="flex min-h-0 flex-1 items-center justify-center bg-black">
          <video src={playing.url} controls autoPlay playsInline className="max-h-full max-w-full" />
        </FullscreenOverlay>
      )}
      {audioDialog}
    </section>
  )
}
