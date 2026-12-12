import { useState } from 'react'

/** Visualização de uma lista (ex.: lista ou tamanho de grade), guardada no dispositivo. */
export function usePersistedView<V extends string>(storageKey: string, values: readonly V[], fallback: V) {
  const [view, setView] = useState<V>(() => {
    try {
      const raw = window.localStorage.getItem(storageKey) as V | null
      return raw && values.includes(raw) ? raw : fallback
    } catch {
      return fallback
    }
  })
  const change = (next: V) => {
    setView(next)
    try {
      window.localStorage.setItem(storageKey, next)
    } catch {
      // Sem persistência: a escolha vale só nesta sessão.
    }
  }
  return [view, change] as const
}
