import type { ComponentType, SVGProps } from 'react'
import { useSearchParams } from 'react-router-dom'
import { SettingsTabBar } from '../../components/SettingsTabBar'
import { GridViewIcon, SpecimenIcon, SunIcon, UserIcon } from '../../components/icons'
import { AccountTab } from './tabs/AccountTab'
import { AppearanceTab } from './tabs/AppearanceTab'
import { DisplayTab } from './tabs/DisplayTab'
import { ProductsTab } from './tabs/ProductsTab'

type SettingsTab = 'appearance' | 'display' | 'products' | 'account'

// Mesma organização do diálogo de Configurações do catálogo: abas em chips,
// conta por último. Aqui não há aba de idioma (a loja é só em português), de
// código do item (o SKU tem prefixos próprios, em Empresa), de modo offline
// nem de coleções.
const TABS: { value: SettingsTab; label: string; Icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { value: 'appearance', label: 'Aparência', Icon: SunIcon },
  { value: 'display', label: 'Exibição', Icon: GridViewIcon },
  { value: 'products', label: 'Produtos', Icon: SpecimenIcon },
  { value: 'account', label: 'Conta', Icon: UserIcon },
]

const isTab = (value: string | null): value is SettingsTab => TABS.some((t) => t.value === value)

/**
 * Configurações da loja (`/configuracoes`). Todas as preferências são deste
 * dispositivo e ficam no `localStorage`; a aba atual vai em `?aba=` para
 * permitir link direto.
 */
export function SettingsPage() {
  const [params, setParams] = useSearchParams()
  const tab: SettingsTab = isTab(params.get('aba')) ? (params.get('aba') as SettingsTab) : 'appearance'

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-4">
        <h1 className="text-xl font-bold text-stone-100">Configurações</h1>
        <p className="mt-1 text-sm text-stone-500">Preferências deste dispositivo.</p>
      </header>

      <SettingsTabBar
        className="pb-3"
        tabs={TABS}
        value={tab}
        onChange={(next) => setParams({ aba: next }, { replace: true })}
      />
      <div className="mb-4 border-b border-stone-800" />

      <div className="space-y-4">
        {tab === 'appearance' && <AppearanceTab />}
        {tab === 'display' && <DisplayTab />}
        {tab === 'products' && <ProductsTab />}
        {tab === 'account' && <AccountTab />}
      </div>
    </div>
  )
}
