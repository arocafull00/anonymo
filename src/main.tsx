import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { CLINIC_THEME } from '@/lib/embed'
import { useSettings } from '@/store/settings'

if (CLINIC_THEME) {
  document.documentElement.dataset.theme = 'clinica'
  const selectHealthProfile = () => useSettings.getState().setProfile('salud')
  if (useSettings.persist.hasHydrated()) selectHealthProfile()
  else useSettings.persist.onFinishHydration(selectHealthProfile)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
