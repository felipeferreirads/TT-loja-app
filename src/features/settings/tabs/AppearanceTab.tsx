import { useSyncExternalStore } from 'react'
import { ThemeSettingsCard, type ThemeBackgroundMode } from '../../../components/ThemeSettingsCard'
import {
  applyTheme,
  getFollowSystemTheme,
  getStoredAccentOnly,
  getStoredTheme,
  getStoredWarmBackground,
  parseTheme,
  setAccentOnly,
  setFollowSystemTheme,
  setWarmBackground,
  subscribeSystemTheme,
  subscribeTheme,
  systemPrefersDark,
  THEME_FAMILIES,
  themeValue,
  type ThemeMode,
} from '../../../lib/theme'

/**
 * Tema da loja. Mesmo card do catálogo (`ThemeSettingsCard`); a diferença é só
 * onde a escolha fica: aqui no `localStorage` deste dispositivo. O menu de
 * aparência do cabeçalho continua como atalho e lê o mesmo armazenamento.
 */
export function AppearanceTab() {
  const theme = useSyncExternalStore(subscribeTheme, getStoredTheme, () => 'dark')
  const accentOnly = useSyncExternalStore(subscribeTheme, getStoredAccentOnly, () => true)
  const warmBackground = useSyncExternalStore(subscribeTheme, getStoredWarmBackground, () => false)
  const followSystem = useSyncExternalStore(subscribeSystemTheme, getFollowSystemTheme, () => false)
  const systemDark = useSyncExternalStore(subscribeSystemTheme, systemPrefersDark, () => true)

  const { family, mode: chosenMode } = parseTheme(theme)
  // Com "seguir o sistema", o modo pintado vem do navegador; a escolha salva guarda só a família.
  const mode: ThemeMode = followSystem ? (systemDark ? 'dark' : 'light') : chosenMode
  const backgroundMode: ThemeBackgroundMode = mode === 'light' && warmBackground ? 'warm' : accentOnly ? 'neutral' : 'full'

  const pickBackground = (next: ThemeBackgroundMode) => {
    setAccentOnly(next !== 'full')
    setWarmBackground(next === 'warm')
  }

  return (
    <ThemeSettingsCard
      labels={{
        title: 'Tema do app',
        description: 'Cor, modo claro ou escuro e fundo. A escolha vale para este dispositivo.',
        modeTitle: 'Modo',
        backgroundTitle: 'Fundo',
        familyTitle: 'Cor',
        full: 'Do tema',
        neutral: 'Neutro',
        warm: 'Quente',
        dark: 'Escuro',
        light: 'Claro',
        system: 'Sistema',
        followSystemDescription:
          'Usa o modo claro ou escuro do aparelho e acompanha a troca automática. A cor escolhida é mantida.',
      }}
      mode={mode}
      onModeChange={(m) => applyTheme(themeValue(family, m))}
      followSystem={followSystem}
      onFollowSystemChange={setFollowSystemTheme}
      backgroundMode={backgroundMode}
      onBackgroundModeChange={pickBackground}
      families={THEME_FAMILIES.map((f) => ({
        key: f.key,
        label: f.label,
        swatch: { accent: f.accent, surface: mode === 'dark' ? f.dark : f.light },
      }))}
      activeFamily={family}
      onFamilyChange={(key) => applyTheme(themeValue(key, mode))}
    />
  )
}
