import { useState } from 'react'
import { PinSetupDialog, type PinSetupMode } from '../../../components/PinSetupDialog'
import { LockIcon } from '../../../components/icons'
import { OptionGroup, SecurityCard, ToggleTrack } from '../../../components/SettingsUi'
import {
  APP_LOCK_GRACE_OPTIONS,
  APP_LOCK_PIN_MAX_LENGTH,
  APP_LOCK_PIN_MIN_LENGTH,
  useAppLock,
} from '../../../lib/appLock'
import { APP_LOCK_SETUP_LABELS, appLock } from '../appLock'

const graceLabel = (seconds: number) => (seconds === 0 ? 'Sempre' : `Após ${seconds / 60} min`)

/**
 * Trava de abertura por PIN. Preferência deste dispositivo: fica no
 * `localStorage`, não no Supabase. Mesmo cartão de segurança do catálogo.
 */
export function AppLockSection() {
  const { config } = useAppLock(appLock)
  const [mode, setMode] = useState<PinSetupMode | null>(null)

  return (
    <>
      <SecurityCard
        icon={<LockIcon />}
        title="Bloquear o app com PIN"
        description="Pede um PIN ao abrir o app e ao voltar depois de um tempo em segundo plano. Vale só para este dispositivo."
        aside={
          <button
            type="button"
            role="switch"
            aria-checked={config !== null}
            aria-label="Bloquear o app com PIN"
            onClick={() => setMode(config ? 'disable' : 'enable')}
            className="rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500"
          >
            <ToggleTrack checked={config !== null} />
          </button>
        }
      >
        {config && (
          <>
            <div>
              <p className="text-sm font-medium text-stone-200">Pedir o PIN novamente</p>
              <p className="mb-2 mt-0.5 text-xs text-stone-500">
                Tempo em segundo plano após o qual o app volta a pedir o PIN.
              </p>
              <OptionGroup
                columns={2}
                value={String(config.graceSeconds)}
                onChange={(v) => appLock.setGraceSeconds(Number(v))}
                options={APP_LOCK_GRACE_OPTIONS.map((s) => ({ value: String(s), label: graceLabel(s) }))}
              />
            </div>
            <button type="button" onClick={() => setMode('change')} className="btn-secondary w-full text-sm sm:w-auto">
              Alterar PIN
            </button>
          </>
        )}
      </SecurityCard>

      {mode && (
        <PinSetupDialog
          mode={mode}
          minLength={APP_LOCK_PIN_MIN_LENGTH}
          maxLength={APP_LOCK_PIN_MAX_LENGTH}
          labels={APP_LOCK_SETUP_LABELS}
          verifyCurrent={appLock.verify}
          onComplete={async (pin) => {
            if (pin) await appLock.setPin(pin)
            else appLock.disable()
          }}
          onClose={() => setMode(null)}
        />
      )}
    </>
  )
}
