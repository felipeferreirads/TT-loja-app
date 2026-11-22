/**
 * Vibração curta de confirmação (toque tátil). Só existe onde o navegador expõe
 * `navigator.vibrate` (Chrome e WebView no Android); no iOS e no desktop é um
 * no-op silencioso. Respeita "reduzir movimento" do sistema.
 */
export function hapticTick(ms = 10): void {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    navigator.vibrate(ms)
  } catch {
    // sem suporte: sem retorno tátil
  }
}
