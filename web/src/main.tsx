import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './lib/AuthContext'
import { ToastProvider } from './lib/ToastContext'

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 15_000, retry: false } },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)

// Appui long (Android, iPad avec souris) : pas de menu contextuel du navigateur
// sur l'interface, comme dans une app native. Les champs de saisie le gardent
// pour copier-coller.
document.addEventListener('contextmenu', (e) => {
  const el = e.target as HTMLElement | null
  if (!el?.closest('input, textarea, select, [contenteditable="true"], .article-body')) e.preventDefault()
})
// Service worker : installabilité et coquille disponible hors ligne.
// Enregistré après le chargement pour ne pas concurrencer le premier rendu.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.error('Service worker non enregistré', err)
    })
  })
}
