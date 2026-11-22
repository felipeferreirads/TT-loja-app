// Trava de abertura do app por PIN — COMPARTILHADO entre o catálogo e a loja
// (ver scripts/shared-ui.mjs; editar no catálogo e rodar `npm run ui:sync`).
//
// Opcional e POR DISPOSITIVO: a configuração fica só no `localStorage` deste
// navegador/aparelho (nada no Supabase). Guarda apenas o hash PBKDF2 com salt
// (`lib/pinHash.ts`), nunca o PIN. Cada app cria a sua instância com uma
// chave própria (`createAppLock('tt_app_lock')` no catálogo,
// `createAppLock('tt_loja_app_lock')` na loja), então as travas dos dois apps
// são independentes mesmo no mesmo navegador.
//
// NÃO é o PIN do modo privado do catálogo (`features/private/PrivacyProvider`,
// gravado em `user_settings`): são dois PINs separados, que só compartilham a
// função de hash.
//
// Alcance: é uma trava de UX contra uso casual do aparelho desbloqueado.
// Quem tem acesso ao `localStorage` do navegador já tem também a sessão do
// Supabase, então o mínimo de 4 dígitos (menor que os 6 do modo privado) não
// enfraquece nada que a trava de fato proteja. A segurança dos dados continua
// sendo login + RLS.

import { useSyncExternalStore } from 'react'
import { generateSalt, hashPin } from './pinHash'

export const APP_LOCK_PIN_MIN_LENGTH = 4
export const APP_LOCK_PIN_MAX_LENGTH = 8

/** Tempo em segundo plano antes de pedir o PIN de novo (0 = sempre). */
export const APP_LOCK_GRACE_OPTIONS = [0, 60, 300, 900] as const
export const APP_LOCK_DEFAULT_GRACE_SECONDS = 60
/** Tempo mínimo de uma recarga de página para continuar destravado. */
const RELOAD_FLOOR_SECONDS = 30

export interface AppLockConfig {
  hash: string
  salt: string
  graceSeconds: number
}

export interface AppLockState {
  /** null = trava desligada neste dispositivo. */
  config: AppLockConfig | null
  /** true = a tela de PIN está sendo exibida. */
  locked: boolean
}

export interface AppLock {
  getState: () => AppLockState
  /** true entre o `beforeunload` de uma recarga e a saída da página. */
  isUnloading: () => boolean
  subscribe: (listener: () => void) => () => void
  /** Liga a trava (ou troca o PIN, mantendo o tempo escolhido). */
  setPin: (pin: string) => Promise<void>
  verify: (pin: string) => Promise<boolean>
  /** Desliga a trava neste dispositivo e apaga o hash. */
  disable: () => void
  setGraceSeconds: (seconds: number) => void
  lock: () => void
  /** Confere o PIN e, se correto, libera o app. */
  unlock: (pin: string) => Promise<boolean>
}

function parseConfig(raw: string | null): AppLockConfig | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as Partial<AppLockConfig>
    if (typeof value.hash !== 'string' || typeof value.salt !== 'string') return null
    return {
      hash: value.hash,
      salt: value.salt,
      graceSeconds: typeof value.graceSeconds === 'number' ? value.graceSeconds : APP_LOCK_DEFAULT_GRACE_SECONDS,
    }
  } catch {
    return null
  }
}

export function createAppLock(storageKey: string): AppLock {
  const read = (): AppLockConfig | null => {
    try {
      return parseConfig(localStorage.getItem(storageKey))
    } catch {
      return null
    }
  }

  // Recarregar a página NÃO é "abrir o app": o `sessionStorage` sobrevive à
  // recarga na mesma aba, mas não a uma aba nova nem ao app fechado e aberto
  // de novo. Ele guarda o instante em que a página foi deixada destravada
  // (`pagehide`/segundo plano). Na carga, se esse instante está dentro do
  // tempo escolhido (com piso de RELOAD_FLOOR_SECONDS, para que "Sempre" não
  // conte a própria recarga), o app volta destravado.
  const sessionKey = `${storageKey}:unlocked-at`
  const readSession = (): number | null => {
    try {
      const value = Number(sessionStorage.getItem(sessionKey))
      return Number.isFinite(value) && value > 0 ? value : null
    } catch {
      return null
    }
  }
  const writeSession = (at: number | null) => {
    try {
      if (at === null) sessionStorage.removeItem(sessionKey)
      else sessionStorage.setItem(sessionKey, String(at))
    } catch {
      // Sem sessionStorage: a recarga volta a pedir o PIN.
    }
  }

  // Ao abrir o app com a trava ligada, ele já nasce travado — exceto na
  // recarga de uma página que estava destravada (ver acima).
  const initial = read()
  const lastUnlocked = readSession()
  const resumed =
    initial !== null &&
    lastUnlocked !== null &&
    Date.now() - lastUnlocked < Math.max(initial.graceSeconds, RELOAD_FLOOR_SECONDS) * 1000
  let state: AppLockState = { config: initial, locked: initial !== null && !resumed }

  const rememberUnlocked = () => {
    if (state.config && !state.locked) writeSession(Date.now())
  }
  // `beforeunload` dispara ANTES do `visibilitychange` de uma recarga: marca
  // que a página está saindo, para o `AppLockGate` não tratar a recarga como
  // ida ao segundo plano (com "Sempre", ele travaria e apagaria o marcador).
  // Se a saída for cancelada (aviso de edição não salva), a próxima
  // interação desfaz a marca.
  let unloading = false
  window.addEventListener('beforeunload', () => {
    unloading = true
    rememberUnlocked()
  })
  const clearUnloading = () => {
    unloading = false
  }
  window.addEventListener('pageshow', clearUnloading)
  window.addEventListener('pointerdown', clearUnloading, true)
  window.addEventListener('keydown', clearUnloading, true)
  window.addEventListener('pagehide', rememberUnlocked)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') rememberUnlocked()
  })
  const listeners = new Set<() => void>()

  const set = (next: Partial<AppLockState>) => {
    state = { ...state, ...next }
    if (!state.config) state.locked = false
    listeners.forEach((l) => l())
  }

  const write = (config: AppLockConfig | null) => {
    try {
      if (config) localStorage.setItem(storageKey, JSON.stringify(config))
      else localStorage.removeItem(storageKey)
    } catch {
      // Armazenamento indisponível (modo privado do navegador): vale só nesta sessão.
    }
    set({ config })
  }

  // Outra aba do mesmo app ligou, desligou ou trocou o PIN.
  const onStorage = (e: StorageEvent) => {
    if (e.key === storageKey) set({ config: parseConfig(e.newValue) })
  }

  const verify = async (pin: string) => {
    const config = state.config
    if (!config) return true
    return (await hashPin(pin, config.salt)) === config.hash
  }

  return {
    getState: () => state,
    isUnloading: () => unloading,
    subscribe: (listener) => {
      if (listeners.size === 0) window.addEventListener('storage', onStorage)
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) window.removeEventListener('storage', onStorage)
      }
    },
    setPin: async (pin) => {
      const salt = generateSalt()
      const hash = await hashPin(pin, salt)
      write({ hash, salt, graceSeconds: state.config?.graceSeconds ?? APP_LOCK_DEFAULT_GRACE_SECONDS })
    },
    verify,
    disable: () => {
      writeSession(null)
      write(null)
    },
    setGraceSeconds: (graceSeconds) => {
      if (state.config) write({ ...state.config, graceSeconds })
    },
    lock: () => {
      if (!state.config) return
      // Travado e recarregado continua travado.
      writeSession(null)
      set({ locked: true })
    },
    unlock: async (pin) => {
      const ok = await verify(pin)
      if (ok) {
        set({ locked: false })
        writeSession(Date.now())
      }
      return ok
    },
  }
}

export function useAppLock(lock: AppLock): AppLockState {
  return useSyncExternalStore(lock.subscribe, lock.getState, lock.getState)
}
