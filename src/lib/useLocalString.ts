import { useCallback, useSyncExternalStore } from 'react'

const EVENT_PREFIX = 'tt_loja:local-string:'

function read(key: string, def: string): string {
  try {
    return window.localStorage.getItem(key) ?? def
  } catch {
    return def
  }
}

/**
 * Preferência de texto local (por dispositivo) em `localStorage`, irmã de
 * `useLocalToggle` (booleano) e `useLocalNumber` (número). Transmite a
 * mudança por um evento na mesma aba, para que Configurações e a tela que lê
 * a preferência fiquem em sincronia. `localStorage` indisponível só faz o
 * valor não persistir.
 */
export function useLocalString(key: string, def: string) {
  const subscribe = useCallback(
    (cb: () => void) => {
      window.addEventListener(EVENT_PREFIX + key, cb)
      window.addEventListener('storage', cb)
      return () => {
        window.removeEventListener(EVENT_PREFIX + key, cb)
        window.removeEventListener('storage', cb)
      }
    },
    [key],
  )
  const value = useSyncExternalStore(
    subscribe,
    () => read(key, def),
    () => def,
  )
  const set = useCallback(
    (next: string) => {
      try {
        window.localStorage.setItem(key, next)
      } catch {
        /* localStorage indisponível — só não persiste */
      }
      window.dispatchEvent(new Event(EVENT_PREFIX + key))
    },
    [key],
  )
  return [value, set] as const
}

/** Escolha entre valores conhecidos: um valor gravado fora da lista cai no padrão. */
export function useLocalChoice<T extends string>(key: string, def: T, allowed: readonly T[]) {
  const [raw, setRaw] = useLocalString(key, def)
  const value = (allowed as readonly string[]).includes(raw) ? (raw as T) : def
  return [value, setRaw as (next: T) => void] as const
}
