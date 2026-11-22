import { useSyncExternalStore } from 'react'
import { isTouchUi, subscribeTouchUi } from './device'

/** `isTouchUi()` reativo: atualiza ao trocar a preferência em Configurações. */
export function useTouchUi(): boolean {
  return useSyncExternalStore(subscribeTouchUi, isTouchUi, () => false)
}
