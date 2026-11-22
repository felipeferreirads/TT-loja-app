import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { App } from './App'
import { registerAppServiceWorker } from './pwa/register'
import { queryClient } from './lib/queryClient'
import { applyTouchUiAttribute } from './lib/device'
import { installSystemThemeListener } from './lib/theme'
import './index.css'

registerAppServiceWorker()
// Interface de toque (tablet): liga/desliga o variante `mouse:` do Tailwind e o tema do sistema.
applyTouchUiAttribute()
installSystemThemeListener()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
)
