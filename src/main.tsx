import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/manrope'
import '@fontsource-variable/eb-garamond'
import '@fontsource/cormorant-garamond/400.css'
import '@fontsource/cormorant-garamond/500.css'
import '@fontsource/cormorant-garamond/600.css'
import './styles/index.css'
import { App } from './app/App'
import { purgeDemoOnce } from './data/demoCleanup'
import { isDesktopApp } from './lib/desktop'

void purgeDemoOnce().catch(() => undefined)

// Offline cache for the web version. The desktop app ships its files locally and needs none.
if (!isDesktopApp && 'serviceWorker' in navigator) {
  void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true })).catch(() => undefined)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
