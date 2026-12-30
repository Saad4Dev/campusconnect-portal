import { BackendStatus } from "./BackendStatus"
import type { ReactNode } from 'react'
import { GraduationCap, Moon, Sun } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAppearance } from '../context/AppearanceContext'
export function AuthLayout({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  const { mode, setMode } = useAppearance()
  return <main className="auth-layout auth-refresh">
    <section className="auth-story" aria-label="CampusConnect">
      <Link className="workspace-brand" to="/login"><span className="brand-icon"><GraduationCap size={26} /></span><span>Campus<span className="brand-light">Connect</span><small>YOUR CAMPUS. CONNECTED.</small></span></Link>
      <div className="auth-story-content"><p className="auth-story-kicker">WELCOME TO YOUR CAMPUS</p><p className="auth-story-title">Your campus.<br />One workspace.</p><p>Classes, campus updates and your community, together.</p></div>
      <span className="auth-story-footer">For students, faculty and campus teams.</span>
    </section>
    <section className="auth-panel">
      <header className="auth-access-header"><Link className="auth-mobile-brand" to="/login"><GraduationCap size={24} />CampusConnect</Link><button type="button" className="icon-button" aria-label="Toggle color theme" onClick={() => setMode(mode === 'light' ? 'dark' : 'light')}>{mode === 'light' ? <Moon size={20} /> : <Sun size={20} />}</button></header>
      <div className="auth-form-wrap"><h1>{title}</h1><p className="auth-description">{description}</p><BackendStatus />{children}</div>
      <footer className="auth-access-footer">CampusConnect · Your connected campus</footer>
    </section>
  </main>
}
