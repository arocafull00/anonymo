import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { EMBED_PROFILES, EMBED_THEME } from '@/lib/embed'
import { useSettings } from '@/store/settings'

if (EMBED_THEME) {
  const profile = EMBED_PROFILES[EMBED_THEME]
  document.documentElement.dataset.theme = EMBED_THEME
  const selectEmbedProfile = () => useSettings.getState().setProfile(profile)
  if (useSettings.persist.hasHydrated()) selectEmbedProfile()
  else useSettings.persist.onFinishHydration(selectEmbedProfile)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
