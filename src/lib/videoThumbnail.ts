/**
 * Miniatura de VÍDEO para a galeria do produto: captura um quadro perto do
 * início (pula o primeiro, que costuma ser preto) e reduz para WebP. Mesmo
 * critério de `captureVideoThumbnail` do catálogo (`lib/image.ts`), sem o
 * restante do processamento de imagem, que a loja não usa.
 *
 * Nunca lança: se o navegador não decodifica o codec ou estoura o tempo,
 * devolve `null` e o vídeo entra sem miniatura (o envio segue).
 */

const THUMB_MAX = 480 // px no maior lado
const THUMB_QUALITY = 0.8
const DECODE_TIMEOUT_MS = 20_000

export interface VideoThumbnail {
  width: number
  height: number
  thumbnail: Blob
}

function waitFor(video: HTMLVideoElement, event: 'loadeddata' | 'seeked'): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), DECODE_TIMEOUT_MS)
    video.addEventListener(
      event,
      () => {
        clearTimeout(timer)
        resolve()
      },
      { once: true },
    )
    video.addEventListener(
      'error',
      () => {
        clearTimeout(timer)
        reject(video.error ?? new Error('erro ao abrir o vídeo'))
      },
      { once: true },
    )
  })
}

export async function captureVideoThumbnail(source: Blob, atSeconds = 0.5): Promise<VideoThumbnail | null> {
  const url = URL.createObjectURL(source)
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  try {
    video.src = url
    await waitFor(video, 'loadeddata')
    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1
    video.currentTime = Math.min(atSeconds, duration / 2)
    await waitFor(video, 'seeked')

    const { videoWidth: width, videoHeight: height } = video
    if (!width || !height) return null
    const scale = Math.min(1, THUMB_MAX / Math.max(width, height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height)
    const thumbnail = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', THUMB_QUALITY))
    return thumbnail ? { width, height, thumbnail } : null
  } catch {
    return null
  } finally {
    // Solta o decodificador e a memória do objeto, tenha dado certo ou não.
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}
