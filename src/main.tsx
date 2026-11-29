import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './contexts/AuthContext'
import { capturePwaInstallPrompt } from './hooks/usePwaInstall'

capturePwaInstallPrompt()
registerSW({ immediate: true })

const rootEl = document.getElementById('root')
if (!rootEl) throw new Error('Root element missing')
// The first HTML response for public pages already contains the copy.
// JavaScript then mounts the app in the same node.
rootEl.replaceChildren()

createRoot(rootEl).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)