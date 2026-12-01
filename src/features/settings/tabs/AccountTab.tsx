import { LogOutIcon } from '../../../components/icons'
import { SettingCard } from '../../../components/SettingsUi'
import { useAuth } from '../../auth/AuthProvider'
import { AppLockSection } from './AppLockSection'

/** Conta: e-mail da sessão, trava de abertura por PIN e saída. */
export function AccountTab() {
  const { session, signOut } = useAuth()

  return (
    <>
      <SettingCard label="E-mail da conta">
        <p className="text-sm text-stone-200">{session?.user.email ?? '—'}</p>
      </SettingCard>

      <AppLockSection />

      <div className="rounded-xl border border-stone-800 bg-stone-900/80 p-4">
        <button
          type="button"
          onClick={() => void signOut()}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-red-900/60 bg-red-950/30 px-4 py-2 text-sm font-medium text-red-400 transition-colors hover:bg-red-950/50"
        >
          <LogOutIcon /> Sair da conta
        </button>
      </div>
    </>
  )
}
