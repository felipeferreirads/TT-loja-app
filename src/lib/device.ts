/**
 * Detecção de capacidade do dispositivo (não de tamanho de tela — para
 * layout responsivo continue usando `matchMedia('(max-width: …)')` com
 * estado, como `TimeChart.tsx`/`LibraryReaderPage.tsx`).
 */

/**
 * O `<input type="file" capture>` abre o app de CÂMERA NATIVO do aparelho e
 * devolve a foto na resolução máxima do sensor — muito acima do que
 * `getUserMedia` + `drawImage` num canvas consegue (esse captura um frame do
 * PREVIEW, tipicamente 720p/1080p). Só que `capture` é ignorado em silêncio
 * no desktop: o navegador abre o seletor de arquivos comum, o que seria um
 * botão "Câmera" que não abre câmera nenhuma. Por isso a captura por câmera
 * do app só existe onde este teste passa.
 *
 * `(pointer: coarse) and (hover: none)` é o teste padrão de "aparelho
 * móvel/tátil de verdade": um notebook com tela sensível ao toque continua
 * reportando `pointer: fine` (o ponteiro PRIMÁRIO é o trackpad/mouse) e
 * `hover: hover`, então não entra aqui. Sem sniffing de user agent.
 */
export function supportsNativeCamera(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false
  if (!('capture' in document.createElement('input'))) return false
  return isTouchUi()
}

/**
 * Preferência POR DISPOSITIVO (localStorage) para a interface de toque:
 * `auto` decide por `detectTouchUi`; `on`/`off` forçam. Existe porque o
 * navegador de um tablet em "site para computador" costuma declarar mouse
 * (`hover: hover`/`pointer: fine`) e a detecção automática não tem como
 * acertar em todos os aparelhos.
 */
export type TouchUiPreference = 'auto' | 'on' | 'off'

const TOUCH_UI_KEY = 'tt_touch_ui'
const TOUCH_UI_EVENT = 'tt:touch-ui'

export function getTouchUiPreference(): TouchUiPreference {
  try {
    const v = window.localStorage.getItem(TOUCH_UI_KEY)
    return v === 'on' || v === 'off' ? v : 'auto'
  } catch {
    return 'auto'
  }
}

/**
 * Detecção automática de aparelho tátil SEM mouse/trackpad, incluindo o
 * tablet em modo "site para computador":
 * - teste clássico (`pointer: coarse` + `hover: none`);
 * - tela de toque e NENHUM ponteiro fino disponível (`any-pointer`): cobre o
 *   caso em que o ponteiro primário é declarado como mouse, mas não há mouse.
 *   Um notebook com tela de toque tem trackpad (`any-pointer: fine`) e não
 *   entra aqui;
 * - iPad em modo desktop: o Safari se identifica como Mac, mas um Mac não
 *   tem tela de toque (`maxTouchPoints` > 1).
 */
function detectTouchUi(): boolean {
  if (typeof window === 'undefined') return false
  if (isTouchDevice()) return true
  const mq = (q: string) => window.matchMedia?.(q).matches ?? false
  const points = navigator.maxTouchPoints ?? 0
  if (points > 0 && mq('(any-pointer: coarse)') && !mq('(any-pointer: fine)')) return true
  return points > 1 && /Macintosh/.test(navigator.userAgent)
}

/** Interface de toque ativa neste dispositivo (preferência + detecção automática). */
export function isTouchUi(): boolean {
  const pref = getTouchUiPreference()
  if (pref !== 'auto') return pref === 'on'
  return detectTouchUi()
}

/**
 * Espelha `isTouchUi()` no `<html data-touch-ui>`: o variante `mouse:` do
 * Tailwind (`index.css`) lê esse atributo para que botões revelados no hover
 * fiquem sempre visíveis quando a interface de toque está ativa.
 */
export function applyTouchUiAttribute(): void {
  if (typeof document === 'undefined') return
  if (isTouchUi()) document.documentElement.setAttribute('data-touch-ui', '')
  else document.documentElement.removeAttribute('data-touch-ui')
}

export function setTouchUiPreference(pref: TouchUiPreference): void {
  try {
    if (pref === 'auto') window.localStorage.removeItem(TOUCH_UI_KEY)
    else window.localStorage.setItem(TOUCH_UI_KEY, pref)
  } catch {
    /* localStorage indisponível — a preferência só não persiste */
  }
  applyTouchUiAttribute()
  window.dispatchEvent(new Event(TOUCH_UI_EVENT))
}

/** Assinatura para `useSyncExternalStore`: reage à troca da preferência (nesta aba ou em outra). */
export function subscribeTouchUi(callback: () => void): () => void {
  window.addEventListener(TOUCH_UI_EVENT, callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener(TOUCH_UI_EVENT, callback)
    window.removeEventListener('storage', callback)
  }
}

/**
 * Aparelho móvel/tátil de verdade — mesmo teste de `supportsNativeCamera`, sem
 * a parte que é específica de câmera.
 *
 * Usado para decidir o que o NAVEGADOR do celular oferece em Configurações →
 * Offline: lá o offline do navegador é trocado pelo download do aplicativo
 * (ver `SettingsDialog.tsx`). Um notebook com tela sensível ao toque continua
 * reportando `pointer: fine`/`hover: hover` e não entra aqui, que é o
 * desejado: no desktop o offline do navegador segue sendo a única opção.
 */
export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia?.('(pointer: coarse) and (hover: none)').matches ?? false
}
