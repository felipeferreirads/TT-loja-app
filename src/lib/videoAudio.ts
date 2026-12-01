// Remoção da trilha de ÁUDIO de um vídeo antes do upload.
//
// Diferente do EXIF (`lib/imageMetadata.ts`, que é sempre removido e não tem
// preferência), aqui o dono decide: o padrão global é remover, e um vídeo
// específico pode ser mantido com áudio pelo toggle da própria mídia. O motivo
// da assimetria é que áudio não carrega coordenada de coleta — o risco é o
// acidente comum de subir um vídeo com conversa de fundo e ele tocar num link
// público —, e há uso legítimo em narrar a procedência da peça.
//
// Por que remux e não "desligar a trilha no cabeçalho": tirar só a referência
// da trilha deixaria os bytes do áudio dentro do arquivo, recuperáveis por quem
// baixasse o original. Seria a mesma classe de erro que evitamos no EXIF —
// esconder em vez de apagar. O remux reescreve o arquivo sem aqueles samples.
//
// Por que remux e não recompressão: `mediabunny` copia os samples de vídeo já
// codificados quando o contêiner de saída aceita o codec de entrada, então o
// vídeo não perde qualidade e o custo não é o tempo de duração do vídeo (que é
// o que uma volta por `MediaRecorder` cobraria).
//
// A biblioteca entra por `import()` DINÂMICO de propósito: só quem sobe vídeo
// paga o download dela — no APK Android o peso de assets já é assunto sensível
// (ver docs/app-android.md).

/** Formatos de contêiner em que sabemos remover o áudio. */
const REMUXABLE = /^video\/(mp4|quicktime|webm|x-m4v)$/

export const isVideoFile = (file: File): boolean => file.type.startsWith('video/')

/**
 * Resolve, para um lote de arquivos, QUAIS vídeos sobem com áudio — a decisão
 * final que `uploadOneMedia` recebe.
 *
 * Existe como função pura porque os dois caminhos de upload (adicionar mídia a
 * um item existente e criar um item novo com mídia junto) precisam decidir
 * igual; duplicar a regra em cada tela é como as duas divergiriam.
 *
 * `stripGlobally` desligado = o dono optou por manter áudio em tudo, e aí não
 * há o que perguntar por vídeo. Ligado = remove, exceto os marcados
 * explicitamente em `explicitKeep` (o toggle por mídia).
 */
export function resolveKeepAudio(
  files: readonly File[],
  stripGlobally: boolean,
  explicitKeep?: ReadonlySet<string>,
): Set<string> {
  const videos = files.filter(isVideoFile).map((f) => f.name)
  if (!stripGlobally) return new Set(videos)
  return new Set(videos.filter((name) => explicitKeep?.has(name)))
}

export type PreparedVideo = {
  /** Arquivo para o Storage como ORIGINAL — nunca perde qualidade, só o áudio quando pedido. */
  original: File
  /**
   * Cópia leve (H.264, no máx. 1080p, ~6 Mbps) para o player, ou `null` quando o
   * próprio `original` já é leve o bastante e toca direto — ver `PLAYABLE_MIN_SIDE`.
   */
  web: File | null
  /** true/false quando sabemos com certeza; null quando não dá pra afirmar (ex.: conversão falhou). */
  hasAudio: boolean | null
  /**
   * `true` quando NADA do que foi pro Storage toca no navegador: codec fora do
   * web (HEVC é o caso comum) que este navegador não conseguiu converter, e sem
   * cópia leve pra cobrir. O arquivo sobe assim mesmo — perder o vídeo do dono
   * seria pior —, mas o dono é avisado ANTES, por `checkVideoUpload`.
   */
  unplayable: boolean
}

/**
 * Diagnóstico, ANTES do upload, de se o vídeo vai conseguir tocar depois de
 * salvo. Existe porque o pior resultado possível aqui é o silencioso: o upload
 * termina "com sucesso", a ficha ganha um vídeo, e só muito depois o dono
 * descobre que ele não abre.
 *
 * - `ok`: toca, ou dá pra converter.
 * - `codec`: o vídeo está num codec fora do web (HEVC/H.265 — o padrão do
 *   iPhone e de celulares Android em "alta eficiência") E este navegador não
 *   consegue decodificá-lo, então nem tocar nem converter é possível aqui.
 * - `browser`: o codec é comum (H.264 e afins), mas ESTE navegador não
 *   consegue abrir o arquivo — o problema é o navegador, não o vídeo, e subir
 *   por outro resolve.
 */
export type VideoUploadCheck = { ok: true } | { ok: false; reason: 'codec' | 'browser' }

/** Este navegador consegue decodificar o arquivo? (`loadeddata` = pelo menos um quadro saiu.) */
async function canBrowserDecode(file: File): Promise<boolean> {
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  const url = URL.createObjectURL(file)
  try {
    video.src = url
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout')), 20_000)
      video.onloadeddata = () => {
        clearTimeout(timer)
        resolve()
      }
      video.onerror = () => {
        clearTimeout(timer)
        reject(video.error ?? new Error('erro ao abrir'))
      }
    })
    return video.videoWidth > 0
  } catch {
    return false
  } finally {
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}

/** Ver `VideoUploadCheck`. Nunca lança: na dúvida responde `ok` e deixa o upload seguir. */
export async function checkVideoUpload(file: File): Promise<VideoUploadCheck> {
  if (!isVideoFile(file)) return { ok: true }
  try {
    const { ALL_FORMATS, BlobSource, Input } = await import('mediabunny')
    const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) })
    if (!(await input.canRead())) return { ok: true }
    const track = await input.getPrimaryVideoTrack()
    const codec = track ? await track.getCodec() : null
    if (await canBrowserDecode(file)) return { ok: true }
    // Não decodifica aqui: a causa muda o conselho que o dono recebe.
    return { ok: false, reason: codec !== null && WEB_CODECS.has(codec) ? 'browser' : 'codec' }
  } catch {
    return { ok: true }
  }
}

/** Codecs de vídeo que Chrome, Firefox e Safari tocam sem plugin. */
const WEB_CODECS = new Set(['avc', 'vp8', 'vp9', 'av1'])

/** Acima disto (maior lado, em pixels) ou de `WEB_RENDITION_MIN_BYTES`, o vídeo ganha uma cópia leve pro player. */
const WEB_MAX_SIDE = 1920
const WEB_RENDITION_MIN_BYTES = 25 * 1024 * 1024
const WEB_BITRATE = 6_000_000

/**
 * Taxa da cópia leve: nunca acima da taxa média do próprio arquivo. Um vídeo
 * longo e já bem comprimido (caso real: 5 min, 464×832, 29 MB ≈ 0,8 Mbps)
 * regravado a 6 Mbps saía com 455 MB — maior que o original, então era
 * descartado, e o app ainda caía no fallback em tempo real.
 */
function renditionBitrate(sourceBitrate: number | null): number {
  if (!sourceBitrate || !Number.isFinite(sourceBitrate)) return WEB_BITRATE
  return Math.max(250_000, Math.min(WEB_BITRATE, Math.round(sourceBitrate * 0.8)))
}

const withExt = (name: string, ext: string) => name.replace(/\.[^./\\]+$/, '') + '.' + ext

/** Teto de tempo pro fallback via `<video>`/canvas — roda em tempo real (a duração do vídeo), não pode ficar sem limite. */
const CANVAS_RENDITION_TIMEOUT_MS = 5 * 60_000

/**
 * Fallback de `prepareVideo` quando o `WebCodecs` (rápido, decodifica em
 * rajada) recusa o vídeo: decodifica pelo MESMO caminho do `<video>` comum —
 * um elemento fora do DOM tocando o arquivo, capturado quadro a quadro num
 * `<canvas>` já no tamanho reduzido, regravado com `MediaRecorder`. Roda em
 * TEMPO REAL (a captura não pode ir mais rápido que a reprodução), então um
 * vídeo de 1 minuto leva ~1 minuto — bem mais lento que o caminho principal,
 * por isso só entra quando o principal falha.
 *
 * WebM (VP8/VP9) em vez de H.264: são os únicos contêiner+codec que
 * `MediaRecorder` grava nativamente em todo navegador com suporte a captura
 * de canvas, sem depender de mais uma sessão de `WebCodecs`.
 *
 * Nunca lança: qualquer falha devolve `null` (fica só o original).
 */
async function renditionViaCanvas(
  file: File,
  opts: { maxSide: number; discardAudio: boolean; bitrate: number },
): Promise<File | null> {
  const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(
    (t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t),
  )
  if (!mimeType) return null

  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  // PRECISA estar DENTRO da viewport visível (não `display:none`, não fora da
  // tela) — o Chrome trata um `<video>` mudo fora da área visível como "vídeo
  // em segundo plano" e interrompe o `play()` sozinho
  // (`AbortError: ... was paused to save power`), mesmo com a aba em foco.
  // `opacity` quase zero + 2x2px DENTRO do canto da tela escapa dessa
  // detecção (fica tecnicamente na viewport) sem aparecer pro dono.
  video.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1'
  document.body.appendChild(video)
  const url = URL.createObjectURL(file)
  video.src = url

  let recorder: MediaRecorder | null = null
  let rafId = 0
  const cleanup = () => {
    if (rafId) cancelAnimationFrame(rafId)
    video.pause()
    video.removeAttribute('src')
    video.load()
    video.remove()
    URL.revokeObjectURL(url)
  }

  try {
    await Promise.race([
      new Promise<void>((resolve, reject) => {
        video.onloadedmetadata = () => resolve()
        video.onerror = () => reject(video.error ?? new Error('falha ao carregar o vídeo'))
      }),
      new Promise<void>((_, reject) => setTimeout(() => reject(new Error('timeout ao carregar metadados')), 30_000)),
    ])

    const w = video.videoWidth
    const h = video.videoHeight
    if (!w || !h) return null
    const scale = Math.min(1, opts.maxSide / Math.max(w, h))
    const even = (n: number) => Math.max(2, Math.round(n / 2) * 2)
    const canvas = document.createElement('canvas')
    canvas.width = even(w * scale)
    canvas.height = even(h * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    const canvasStream = canvas.captureStream(30)
    const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()]
    if (!opts.discardAudio) {
      // `captureStream` do próprio `<video>` traz o áudio (se houver) em
      // sincronia com a reprodução; o vídeo dessa stream é descartado (usamos
      // só o do canvas, já reduzido).
      try {
        const mediaStream = (video as HTMLVideoElement & { captureStream?: () => MediaStream }).captureStream?.()
        tracks.push(...(mediaStream?.getAudioTracks() ?? []))
      } catch {
        // Sem áudio no fallback não é motivo pra desistir da cópia leve.
      }
    }
    const stream = new MediaStream(tracks)
    const chunks: BlobPart[] = []
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: opts.bitrate })
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data)
    }

    const draw = () => {
      if (ctx && !video.paused && !video.ended) ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
      rafId = requestAnimationFrame(draw)
    }

    const recordingDone = new Promise<void>((resolve, reject) => {
      video.onended = () => resolve()
      video.onerror = () => reject(video.error ?? new Error('falha durante a reprodução'))
    })

    recorder.start()
    await video.play()
    draw()
    await Promise.race([
      recordingDone,
      new Promise<void>((_, reject) => setTimeout(() => reject(new Error('timeout na captura')), CANVAS_RENDITION_TIMEOUT_MS)),
    ])

    const stopped = new Promise<void>((resolve) => {
      recorder!.onstop = () => resolve()
    })
    recorder.stop()
    await stopped

    const blob = new Blob(chunks, { type: 'video/webm' })
    if (blob.size === 0 || blob.size >= file.size) return null
    return new File([blob], withExt(file.name, 'webm'), { type: 'video/webm', lastModified: file.lastModified })
  } catch (err) {
    console.warn('[videoAudio] fallback via <video>/canvas também falhou', err)
    return null
  } finally {
    cleanup()
  }
}

/**
 * Só um vídeo por vez passa pelo codificador de hardware do navegador.
 *
 * Sem isto, subir 3 vídeos de uma vez (UPLOAD_CONCURRENCY) dispara 3 sessões de
 * `VideoEncoder` ao mesmo tempo — a maioria das GPUs só sustenta uma sessão de
 * codificação de hardware por vez, então a 2ª/3ª falha (ou o driver trava) e a
 * conversão é silenciosamente perdida, o vídeo sobe cru. Enfileirar aqui, num
 * módulo compartilhado por todos os uploads, é mais simples que coordenar entre
 * as duas telas de upload.
 */
let encodeQueue: Promise<unknown> = Promise.resolve()
function serialized<T>(work: () => Promise<T>): Promise<T> {
  const run = encodeQueue.then(work, work)
  encodeQueue = run.catch(() => {})
  return run
}

/**
 * Processa UM vídeo pro upload: decide once (um único `Input`, sem reler o
 * arquivo duas vezes) se o ORIGINAL precisa virar H.264/MP4 para tocar sozinho
 * e se vale a pena gerar a cópia leve pro player.
 *
 * Regra chave para não fazer o trabalho pesado (decodificar+codificar um vídeo
 * 4K) duas vezes: quando uma cópia leve VAI existir, o original NÃO precisa ser
 * transcodificado — só perde o áudio (remux barato, sem decodificar quadro a
 * quadro) — porque quem toca o vídeo no app usa a cópia leve, não o original.
 * O original só vira H.264/MP4 de propósito quando ELE MESMO vai ser a fonte de
 * reprodução (vídeo já pequeno o bastante para não precisar de cópia leve).
 *
 * Nunca lança: qualquer falha faz o original subir como está (`web: null`,
 * `hasAudio: null`) em vez de travar o upload ou perder o arquivo.
 */
export async function prepareVideo(file: File, opts: { discardAudio: boolean }): Promise<PreparedVideo> {
  if (!REMUXABLE.test(file.type)) return { original: file, web: null, hasAudio: null, unplayable: false }

  return serialized(async () => {
    try {
      const { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Output, Mp4OutputFormat, WebMOutputFormat } =
        await import('mediabunny')

      const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) })
      if (!(await input.canRead())) return { original: file, web: null, hasAudio: null, unplayable: false }

      const hasAudioTrack = (await input.getAudioTracks()).length > 0
      const videoTrack = await input.getPrimaryVideoTrack()
      const codec = videoTrack ? await videoTrack.getCodec() : null
      const codecOk = codec !== null && WEB_CODECS.has(codec)
      const isMov = file.type === 'video/quicktime'
      const isWebm = file.type === 'video/webm'
      const w = videoTrack?.displayWidth ?? 0
      const h = videoTrack?.displayHeight ?? 0
      // Duração e taxa média do arquivo: um vídeo pesado só por ser LONGO (taxa
      // já baixa, resolução já pequena) não fica mais leve regravado — a cópia
      // leve só vale por tamanho quando a taxa média passa da taxa-alvo.
      const duration = await input.computeDuration().catch(() => 0)
      const sourceBitrate = duration > 0 ? (file.size * 8) / duration : null
      const oversized = Math.max(w, h) > WEB_MAX_SIDE
      const heavy = file.size >= WEB_RENDITION_MIN_BYTES && (sourceBitrate === null || sourceBitrate > WEB_BITRATE)
      const needsWebRendition = w > 0 && h > 0 && (oversized || heavy)
      const webBitrate = renditionBitrate(sourceBitrate)

      const stripAudio = opts.discardAudio && hasAudioTrack

      // A CÓPIA LEVE VEM PRIMEIRO, de propósito — é ela que decide se o
      // ORIGINAL precisa ser transcodificado. A ordem inversa foi um bug real:
      // o código assumia que a cópia leve ia existir, pulava o transcode do
      // original "porque ninguém vai tocar por ele" e, quando a cópia falhava
      // (navegador sem decodificador pro codec de entrada), sobrava no Storage
      // um arquivo em codec fora do web — que não toca em lugar nenhum, SEM
      // nenhum aviso. Foi exatamente o que aconteceu com .mov/HEVC.
      let web: File | null = null
      if (needsWebRendition && videoTrack) {
        // Só uma falha REAL do WebCodecs justifica o fallback em tempo real. Se a
        // conversão rodou e só não ficou menor, o fallback não faria melhor.
        let webCodecsFailed = false
        try {
          const scale = Math.min(1, WEB_MAX_SIDE / Math.max(w, h))
          const even = (n: number) => Math.max(2, Math.round(n / 2) * 2)
          // Reusa o MESMO `input` (mesma leitura de arquivo); um 2º `Input` só
          // decodificaria os mesmos bytes de novo à toa.
          const webOutput = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() })
          const webConversion = await Conversion.init({
            input,
            output: webOutput,
            video: { codec: 'avc', width: even(w * scale), height: even(h * scale), fit: 'contain', bitrate: webBitrate, forceTranscode: true },
            ...(opts.discardAudio ? { audio: { discard: true } } : {}),
          })
          if (webConversion.isValid) {
            await webConversion.execute()
            const buffer = webOutput.target.buffer
            if (buffer && buffer.byteLength < file.size) {
              web = new File([buffer], withExt(file.name, 'mp4'), { type: 'video/mp4', lastModified: file.lastModified })
            }
          } else {
            webCodecsFailed = true
            console.warn('[videoAudio] cópia leve (WebCodecs) inválida', webConversion.discardedTracks)
          }
        } catch (err) {
          webCodecsFailed = true
          console.warn('[videoAudio] falha ao gerar a cópia leve via WebCodecs — tentando via <video>', err)
        }
        // `WebCodecs` (usado acima) recusa alguns vídeos que o `<video>` comum
        // toca sem problema — nível de compressão alto sem decodificador de
        // HARDWARE disponível (comum em PC sem GPU dedicada/notebook fraco) é o
        // caso real que motivou isto: `VideoDecoder.configure()` lança
        // `OperationError` mesmo quando `isConfigSupported()` respondia `true`
        // pra forma do vídeo (resolução/perfil), porque o nível exato do
        // arquivo real não é verificável sem decodificar. Como último recurso,
        // usa o MESMO caminho de decodificação do player (canvas capturando os
        // quadros do `<video>`) — mais lento (roda em tempo real, não em
        // rajada) e com mais perda de qualidade, mas funciona onde o
        // `WebCodecs` não funciona.
        // Vídeo mais longo que o teto de tempo do fallback estouraria o limite de
        // qualquer jeito: pular em vez de deixar o envio parado esse tempo todo.
        const fitsCanvasTimeout = duration <= 0 || duration * 1000 < CANVAS_RENDITION_TIMEOUT_MS * 0.9
        if (!web && webCodecsFailed && fitsCanvasTimeout) {
          web = await renditionViaCanvas(file, { maxSide: WEB_MAX_SIDE, discardAudio: opts.discardAudio, bitrate: webBitrate })
        }
      }

      // Com a cópia leve pronta, o original vira só arquivo/download e NÃO
      // precisa ser tocável. Sem ela, é ELE a fonte de reprodução do player —
      // e aí precisa estar num codec que o navegador toque.
      const codecNeedsTranscode = !codecOk && !web
      const useWebm = isWebm && codecOk

      /** Uma passada de conversão sobre o original. `null` = falhou; nunca lança. */
      const convertOriginal = async (transcode: boolean): Promise<File | null> => {
        try {
          const output = new Output({ format: useWebm ? new WebMOutputFormat() : new Mp4OutputFormat(), target: new BufferTarget() })
          const conversion = await Conversion.init({
            input,
            output,
            ...(stripAudio ? { audio: { discard: true } } : {}),
            ...(transcode ? { video: { codec: 'avc' as const, forceTranscode: true } } : {}),
          })
          if (!conversion.isValid) {
            console.warn('[videoAudio] conversão do original inválida', conversion.discardedTracks)
            return null
          }
          await conversion.execute()
          const buffer = output.target.buffer
          if (!buffer) return null
          return new File([buffer], useWebm ? file.name : withExt(file.name, 'mp4'), {
            type: useWebm ? 'video/webm' : 'video/mp4',
            lastModified: file.lastModified,
          })
        } catch (err) {
          console.warn('[videoAudio] falha na conversão do original', err)
          return null
        }
      }

      let original = file
      let playable = codecOk
      let audioRemoved = false
      if (codecNeedsTranscode) {
        const converted = await convertOriginal(true)
        if (converted) {
          original = converted
          playable = true
          audioRemoved = stripAudio
        }
      }
      // Ou o transcode acima falhou (codec que este navegador não decodifica),
      // ou nunca foi preciso. De todo jeito ainda tira o áudio e arruma o
      // contêiner: isso é remux puro (copia os samples já codificados, sem
      // decodificar), então funciona mesmo onde o transcode não funciona.
      if (original === file && (stripAudio || isMov)) {
        const remuxed = await convertOriginal(false)
        if (remuxed) {
          original = remuxed
          audioRemoved = stripAudio
        }
      }

      // `hasAudio` descreve o ARQUIVO que foi pro Storage, não a preferência: se
      // as conversões falharem, o áudio continua lá e não dá pra afirmar que não.
      const hasAudio = !hasAudioTrack ? false : audioRemoved ? false : opts.discardAudio ? null : true
      return { original, web, hasAudio, unplayable: !web && !playable }
    } catch (err) {
      console.warn('[videoAudio] falha ao processar vídeo', err)
      return { original: file, web: null, hasAudio: null, unplayable: false }
    }
  })
}
