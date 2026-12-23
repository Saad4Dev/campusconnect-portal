import { useEffect, useState } from 'react'
import { Alert, Button } from '@mui/material'
import { Mail } from 'lucide-react'
import axios from 'axios'
import { api } from '../lib/api'
export function EmailRequest({ email, kind = 'resend', label = 'Resend confirmation' }: { email: string; kind?: 'resend' | 'recover'; label?: string }) {
  const [busy, setBusy] = useState(false), [seconds, setSeconds] = useState(0), [message, setMessage] = useState(''), [failed, setFailed] = useState(false)
  useEffect(() => { if (!seconds) return; const timer = window.setTimeout(() => setSeconds(value => value - 1), 1000); return () => clearTimeout(timer) }, [seconds])
  return <div className="auth-email-request"><Button variant="outlined" loading={busy} disabled={busy || seconds > 0 || !email.trim()} startIcon={<Mail size={17} />} onClick={async () => {
    setBusy(true); setMessage(''); setFailed(false)
    try { const { data } = await api.post('/auth/' + kind, { email }); setMessage(data.message); setSeconds(data.retryAfter || 60) }
    catch (error) { setFailed(true); setMessage(error instanceof Error ? error.message : 'We could not request the email. Please try again.'); if (axios.isAxiosError(error) && error.response?.status === 429) setSeconds(60) }
    finally { setBusy(false) }
  }}>{seconds ? `Request again in ${seconds}s` : label}</Button>{message && <Alert severity={failed ? 'error' : 'info'}>{message}</Alert>}</div>
}
