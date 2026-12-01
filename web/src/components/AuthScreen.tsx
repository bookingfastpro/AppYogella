import type { ReactNode } from 'react'
import logo from '../assets/logo-yogella.webp'

/**
 * Écran des pages publiques : fond crème, logo au centre, actions en bas.
 */
export function AuthScreen({ children }: { children: ReactNode }) {
  return (
    <div className="auth-hero">
      <div className="auth-hero-content">
        <header className="auth-hero-brand">
          <h1 className="auth-hero-logo">
            <img src={logo} alt="Yogella" />
          </h1>
        </header>
        <div className="auth-hero-panel">{children}</div>
      </div>
    </div>
  )
}
