import { useEffect, useState } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { Alert, Button, TextField } from '@mui/material'
import { ArrowRight, ArrowUpRight, Check } from 'lucide-react'
import axios from 'axios'
import { useAuth } from '../context/AuthContext'
import { demoAccounts } from '../lib/demoAuth'
import { DEMO_MODE } from '../lib/demoService'
import { AuthLayout } from '../components/AuthLayout'
import { PasswordField } from '../components/PasswordField'
import { EmailRequest } from '../components/EmailRequest'
import type { Role } from '../types'
export function LoginPage() {
  const location = useLocation(), requested = location.state?.from
  const destination = typeof requested === 'string' && /^\/(dashboard|profile|attendance|timetable|notices|resources|opportunities|hub|ai-assistant)$/.test(requested) ? requested : '/dashboard'
  const { login, register } = useAuth(), navigate = useNavigate()
  const [mode, setMode] = useState<'login' | 'register'>('login'), [busy, setBusy] = useState(false), [error, setError] = useState(''), [errorCode, setErrorCode] = useState('')
  const [confirmationEmail, setConfirmationEmail] = useState('')
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirmPassword: '', role: 'STUDENT' as Role })
  const [previewing, setPreviewing] = useState(false)
  const pending = busy || previewing
  const [selectedRole, setSelectedRole] = useState('STUDENT')
  useEffect(() => { document.title = mode === 'login' ? 'Sign in · CampusConnect' : 'Create account · CampusConnect' }, [mode])
  const switchMode = (value: 'login' | 'register') => { setMode(value); setError(''); setErrorCode(''); setConfirmationEmail(''); setForm(current => ({ ...current, password: '', confirmPassword: '' })) }
  const startDemo = async () => {
    const account = demoAccounts.find(a => a.user.role === selectedRole)!
    setPreviewing(true); setError(''); setErrorCode('')
    try { localStorage.setItem('campusconnect_guest_entry', '1'); await login(account.email, account.password); navigate(destination) }
    catch { setError('Unable to open the preview. Please try again.') }
    finally { localStorage.removeItem('campusconnect_guest_entry'); setPreviewing(false) }
  }
  return <AuthLayout title={confirmationEmail ? 'Check your inbox' : mode === 'login' ? 'Sign in to CampusConnect' : 'Create your account'} description={confirmationEmail ? 'Confirm your email address to open your campus workspace.' : mode === 'login' ? 'Welcome back. Sign in to continue to your workspace.' : 'Get started with your name, email and a secure password.'}>
    <div className="auth-tabs">
      <button type="button" disabled={pending} aria-pressed={mode === 'login'} className={mode === 'login' ? 'active' : ''} onClick={() => switchMode('login')}>Sign in</button>
      <button type="button" disabled={pending} aria-pressed={mode === 'register'} className={mode === 'register' ? 'active' : ''} onClick={() => switchMode('register')}>Create account</button>
    </div>
    {error && <Alert severity={errorCode === 'email_not_confirmed' ? 'warning' : 'error'} role="alert">{error}</Alert>}
    {errorCode === 'email_not_confirmed' && <EmailRequest email={form.email} />}
    {confirmationEmail ? <section className="auth-confirmation" aria-label="Email confirmation requested">
      <p>If this address is eligible, use the confirmation link sent to <strong>{confirmationEmail}</strong>.</p><p>Already have an account? Sign in or <Link to="/account">reset your password</Link>.</p>
      <EmailRequest email={confirmationEmail} /><p className="auth-help">Check spam or junk, confirm the address is correct, and allow a few minutes. Links expire after 30 minutes.</p>
      <Button onClick={() => switchMode('login')}>Back to sign in</Button>
    </section> : <form className="auth-form" onSubmit={async e => {
      e.preventDefault(); setError(''); setErrorCode('')
      if (mode === 'register' && form.password !== form.confirmPassword) { setError('The passwords do not match. Please check both fields.'); return }
      setBusy(true)
      try {
        if (mode === 'login') { await login(form.email, form.password); navigate(destination) }
        else { const result = await register(form); if (result.verificationRequired) { setConfirmationEmail(form.email.trim().toLowerCase()); setForm(current => ({ ...current, password: '', confirmPassword: '' })) } else navigate(destination) }
      } catch (error) { setError(error instanceof Error ? error.message : 'Please check your details and try again.'); if (axios.isAxiosError(error)) setErrorCode(error.response?.data?.code || '') }
      finally { setBusy(false) }
    }}>
      {mode === 'register' && <TextField required label="Full name" autoComplete="name" value={form.fullName} disabled={pending} onChange={e => setForm({ ...form, fullName: e.target.value })} slotProps={{ htmlInput: { minLength: 2, maxLength: 120 } }} />}
      <TextField required label="Email address" type="email" autoComplete="username" disabled={pending} value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} slotProps={{ htmlInput: { maxLength: 254 } }} />
      <PasswordField value={form.password} disabled={pending} onChange={e => setForm({ ...form, password: e.target.value })} minimum={mode === 'register' ? 12 : 1} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} helperText={mode === 'register' ? 'Use at least 12 characters. A longer passphrase is easier to remember.' : undefined} />
      {mode === 'register' && <PasswordField label="Confirm password" value={form.confirmPassword} disabled={pending} onChange={e => setForm({ ...form, confirmPassword: e.target.value })} minimum={12} autoComplete="new-password" />}
      {mode === 'login' ? <Link className="auth-forgot" to="/account">Forgot your password?</Link> : <p className="auth-help">New accounts join as students. Campus administrators manage staff access.</p>}
      <Button type="submit" variant="contained" loading={busy} disabled={pending} endIcon={<ArrowRight size={17} />}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in to workspace' : 'Create account'}</Button>
    </form>}
    {DEMO_MODE && <section className="explore-card compact-preview" aria-label="Guest preview"><div className="auth-preview-heading"><strong>Explore without an account</strong><span>PREVIEW</span></div>
      <div className="demo-role-grid">{demoAccounts.map(account => <button type="button" key={account.role} disabled={pending} aria-pressed={selectedRole === account.user.role} className={selectedRole === account.user.role ? 'selected' : ''} onClick={() => setSelectedRole(account.user.role)}><span>{account.role}</span>{selectedRole === account.user.role && <Check size={14} />}</button>)}</div>
      <Button fullWidth variant="outlined" loading={previewing} disabled={pending} onClick={() => void startDemo()} endIcon={<ArrowUpRight size={17} />}>Explore Preview</Button><small>Sample campus data · Changes stay on this device.</small>
    </section>}
  </AuthLayout>
}
