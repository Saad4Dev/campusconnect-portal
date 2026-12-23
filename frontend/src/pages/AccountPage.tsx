import axios from 'axios'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, TextField, Alert } from '@mui/material'
import { ArrowRight, Mail, CheckCircle2 } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth, type AccountSession } from '../context/AuthContext'
import { AuthLayout } from '../components/AuthLayout'
import { PasswordField } from '../components/PasswordField'
import { EmailRequest } from '../components/EmailRequest'
type EmailLink = { tokenHash: string | null; type: string; access: string | null; refresh: string | null; expired: boolean; recoveryFlag: boolean }
function readLink(): EmailLink {
  const query = new URLSearchParams(window.location.search), hash = new URLSearchParams(window.location.hash.slice(1))
  return { tokenHash: query.get('token_hash'), type: query.get('type') || hash.get('type') || 'signup', access: hash.get('access_token'), refresh: hash.get('refresh_token'), expired: !!(query.get('error') || hash.get('error') || hash.get('error_code')), recoveryFlag: query.has('recovery') }
}
export default function AccountPage() {
  const [link] = useState(readLink), { acceptSession } = useAuth(), navigate = useNavigate()
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [confirm, setConfirm] = useState(''), [message, setMessage] = useState(''), [error, setError] = useState(link.expired ? 'This link has expired or has already been used. Request a new link below.' : ''), [busy, setBusy] = useState(false), [done, setDone] = useState(false), [linkFailed, setLinkFailed] = useState(false), [cooldown, setCooldown] = useState(0)
  const verified = useRef<AccountSession | null>(null)
  const hasLink = !!(link.tokenHash || (link.access && link.refresh)), reset = ['recovery', 'invite'].includes(link.type), invalid = linkFailed || link.expired || (link.recoveryFlag && !hasLink)
  const title = done ? 'Your password is ready' : invalid ? 'Request a new email link' : hasLink ? reset ? link.type === 'invite' ? 'Welcome to CampusConnect' : 'Choose a new password' : 'Confirm your email' : 'Reset your password'
  useEffect(() => { document.title = title + ' · CampusConnect' }, [title])
  useEffect(() => { if (!cooldown) return; const timer = window.setTimeout(() => setCooldown(value => value - 1), 1000); return () => clearTimeout(timer) }, [cooldown])
  const failed = (error: unknown, fallback: string) => { setError(error instanceof Error ? error.message : fallback); if (axios.isAxiosError(error) && error.response?.status === 410) setLinkFailed(true) }
  const verify = async () => {
    if (verified.current) return verified.current
    const { data } = await (link.tokenHash ? api.post<AccountSession>('/auth/verify', { tokenHash: link.tokenHash, type: link.type }) : api.post<AccountSession>('/auth/session', { accessToken: link.access, refreshToken: link.refresh }))
    verified.current = data
    window.history.replaceState(window.history.state, '', '/account')
    return data
  }
  return <AuthLayout title={title} description={done ? 'You can now open your campus workspace.' : hasLink && !invalid ? reset ? 'Set a secure password to access your account.' : 'Continue below to verify this link and open your account.' : 'Enter your account email. We’ll help you get back in.'}>
    {error && <Alert severity="error" role="alert">{error}</Alert>}{message && <Alert severity="info">{message}</Alert>}
    {done ? <section className="auth-confirmation"><CheckCircle2 size={32} /><p>Your password was updated successfully.</p><Button variant="contained" endIcon={<ArrowRight size={17} />} onClick={() => navigate('/dashboard', { replace: true })}>Open workspace</Button></section> : hasLink && !invalid ? reset ? <form className="auth-form" onSubmit={async e => {
      e.preventDefault(); setError('')
      if (password !== confirm) { setError('The passwords do not match. Please check both fields.'); return }
      setBusy(true)
      try { const session = await verify(); await api.put('/auth/password', { password }, { headers: { Authorization: `Bearer ${session.token}` } }); acceptSession(session); setPassword(''); setConfirm(''); setDone(true) }
      catch (error) { failed(error, 'We could not update your password. Please try a fresh link.') }
      finally { setBusy(false) }
    }}>
      <PasswordField label="New password" value={password} disabled={busy} onChange={e => setPassword(e.target.value)} minimum={12} autoComplete="new-password" helperText="Use at least 12 characters. Choose a password you have not used before." />
      <PasswordField label="Confirm new password" value={confirm} disabled={busy} onChange={e => setConfirm(e.target.value)} minimum={12} autoComplete="new-password" />
      <Button type="submit" variant="contained" loading={busy} disabled={busy}>Set password</Button>
    </form> : <section className="auth-confirmation"><p>This secure link confirms the email address for your CampusConnect account.</p><Button variant="contained" loading={busy} disabled={busy} endIcon={<ArrowRight size={17} />} onClick={async () => { setBusy(true); setError(''); try { const session = await verify(); acceptSession(session); navigate('/dashboard', { replace: true }) } catch (error) { failed(error, 'This link is no longer valid. Request another email below.') } finally { setBusy(false) } }}>Confirm email</Button><Link to="/account">Request a password reset instead</Link></section> : <form className="auth-form" onSubmit={async e => {
      e.preventDefault(); setBusy(true); setError(''); setMessage('')
      try { const { data } = await api.post('/auth/recover', { email }); setMessage(data.message); setCooldown(60) }
      catch (error) { setError(error instanceof Error ? error.message : 'We could not request a reset email. Please try again.') }
      finally { setBusy(false) }
    }}><TextField required fullWidth label="Email address" type="email" autoComplete="email" value={email} disabled={busy} onChange={e => setEmail(e.target.value)} />
      <Button type="submit" variant="contained" loading={busy} disabled={busy || cooldown > 0} startIcon={<Mail size={17} />}>{cooldown ? `Request again in ${cooldown}s` : "Send password reset link"}</Button>
      <EmailRequest email={email} />
    </form>}
    {!done && (!hasLink || invalid) && <p className="auth-help">Check spam or junk if your email hasn’t arrived. Allow a few minutes before requesting another link. Links expire after 30 minutes.{link.type === 'invite' && ' For a new invitation, contact your campus administrator.'}</p>}
    <Link className="auth-back-link" to="/login">Back to sign in</Link>
  </AuthLayout>
}
