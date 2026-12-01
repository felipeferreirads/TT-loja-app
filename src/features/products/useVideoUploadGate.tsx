import { useCallback, useRef, useState, type ReactNode } from 'react'
import { useConfirm } from '../../components/DialogProvider'
import { checkVideoUpload, isVideoFile, resolveKeepAudio } from '../../lib/videoAudio'
import { useStripVideoAudio } from '../settings/prefs'
import { KeepAudioDialog } from './KeepAudioDialog'

const UNPLAYABLE_MESSAGES = {
  codec: (name: string) =>
    `O vídeo "${name}" está em um formato (HEVC/H.265) que este navegador não consegue abrir nem converter. Se continuar, o arquivo será salvo, mas não será reproduzido no app.\n\nPara que funcione, converta o arquivo para MP4/H.264 antes de enviar ou envie por outro navegador (o Microsoft Edge costuma funcionar).\n\nEnviar mesmo assim?`,
  browser: (name: string) =>
    `Este navegador não conseguiu abrir o vídeo "${name}". Se continuar, o arquivo será salvo sem miniatura e sem a versão otimizada, e pode não ser reproduzido no app.\n\nO problema é do navegador, não do arquivo: enviar o mesmo vídeo por outro navegador (como o Microsoft Edge) deve resolver.\n\nEnviar mesmo assim?`,
}

/**
 * Etapa que precede o envio de mídia do produto, comum à galeria e ao produto
 * novo: (1) avisa sobre vídeo que não vai tocar depois de salvo, antes de
 * gastar tempo enviando; (2) com "Remover o áudio dos vídeos" ligado, pergunta
 * quais vídeos mantêm o som.
 *
 * `gate(files)` devolve os nomes dos vídeos que devem MANTER o áudio (a decisão
 * final, já com a preferência aplicada) ou `null` se o envio foi cancelado.
 * `dialog` precisa ser renderizado pelo chamador.
 */
export function useVideoUploadGate() {
  const confirm = useConfirm()
  const [stripVideoAudio] = useStripVideoAudio()
  const [pending, setPending] = useState<{ videos: File[] } | null>(null)
  const resolver = useRef<((keep: Set<string> | null) => void) | null>(null)

  const gate = useCallback(
    async (files: File[]): Promise<Set<string> | null> => {
      const videos = files.filter(isVideoFile)
      for (const video of videos) {
        const check = await checkVideoUpload(video)
        if (check.ok) continue
        if (!(await confirm(UNPLAYABLE_MESSAGES[check.reason](video.name)))) return null
      }
      if (!stripVideoAudio || videos.length === 0) return resolveKeepAudio(files, stripVideoAudio)
      const explicit = await new Promise<Set<string> | null>((resolve) => {
        resolver.current = resolve
        setPending({ videos })
      })
      return explicit ? resolveKeepAudio(files, stripVideoAudio, explicit) : null
    },
    [confirm, stripVideoAudio],
  )

  const settle = (keep: Set<string> | null) => {
    resolver.current?.(keep)
    resolver.current = null
    setPending(null)
  }

  const dialog: ReactNode = pending ? (
    <KeepAudioDialog videos={pending.videos} onCancel={() => settle(null)} onConfirm={(keep) => settle(keep)} />
  ) : null

  return { gate, dialog }
}
