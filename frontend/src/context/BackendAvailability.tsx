import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
const Context = createContext({ unavailable: false, checking: false, retry: () => {} })
// Read-only checks use fetch directly, so preview routing cannot mask a real outage.
export function BackendAvailabilityProvider({ children }: { children: ReactNode }) {
  const [unavailable, setUnavailable] = useState(false), [checking, setChecking] = useState(false), [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true, pending = false, lastCheck = 0
    const controller = new AbortController()
    const check = async () => {
      if (pending || document.visibilityState === 'hidden' || Date.now() - lastCheck < 30000) return
      pending = true; lastCheck = Date.now(); setChecking(true)
      try {
        const response = await fetch('/api/health', { cache: 'no-store', signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]) })
        const data = await response.json()
        const healthy = response.ok && data.status === 'ok' && data.checks?.database?.status === 'ok' && data.checks?.authentication?.status === 'ok'
        if (active) setUnavailable(!healthy)
      } catch { if (active) setUnavailable(true) }
      finally { pending = false; if (active) setChecking(false) }
    }
    void check()
    const timer = window.setInterval(() => void check(), 300000)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('online', check)
    return () => { active = false; controller.abort(); clearInterval(timer); document.removeEventListener('visibilitychange', check); window.removeEventListener('online', check) }
  }, [revision])
  return <Context.Provider value={{ unavailable, checking, retry: () => setRevision(value => value + 1) }}>{children}</Context.Provider>
}
// eslint-disable-next-line react-refresh/only-export-components
export const useBackendAvailability = () => useContext(Context)
