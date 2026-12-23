import { useCallback, createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import axios from 'axios'
import { readStored } from '../lib/storage'
import { api } from '../lib/api'
import type { AuthResponse, RegisterInput, UserProfile } from '../types'

/* eslint-disable react-refresh/only-export-components */
export type AccountSession = AuthResponse & { refreshToken?: string }
type RegistrationResult = { verificationRequired: boolean; message?: string }
interface AuthContextValue {
  token: string | null
  user: UserProfile | null
  loading: boolean
  sessionError: string
  login: (email: string, password: string) => Promise<void>
  register: (input: RegisterInput) => Promise<RegistrationResult>
  acceptSession: (session: AccountSession) => void
  updateProfile: (user: UserProfile) => void
  logout: () => void
}
const AuthContext = createContext<AuthContextValue | undefined>(undefined)
const TOKEN_KEY = 'campusconnect_token', USER_KEY = 'campusconnect_user', REFRESH_KEY = 'campusconnect_refresh'
export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(localStorage.getItem(TOKEN_KEY))
  const [user, setUser] = useState<UserProfile | null>(() => readStored<UserProfile | null>(USER_KEY, null))
  const [loading, setLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')
  const version = useRef(0)
  const clearSession = useCallback(() => {
    version.current++
    for (const key of [TOKEN_KEY, USER_KEY, REFRESH_KEY]) localStorage.removeItem(key)
    setToken(null); setUser(null); setLoading(false); setSessionError('')
  }, [])
  const acceptSession = useCallback((data: AccountSession) => {
    version.current++
    if (data.refreshToken) localStorage.setItem(REFRESH_KEY, data.refreshToken)
    else localStorage.removeItem(REFRESH_KEY)
    localStorage.setItem(TOKEN_KEY, data.token)
    localStorage.setItem(USER_KEY, JSON.stringify(data.user))
    setToken(data.token); setUser(data.user); setLoading(false); setSessionError('')
  }, [])
  useEffect(() => {
    let active = true
    const snapshot = version.current
    const syncProfile = async () => {
      if (!token) { setLoading(false); return }
      try {
        const { data } = await api.get<UserProfile>('/auth/me')
        if (active && snapshot === version.current) {
          setUser(data); setSessionError('')
          localStorage.setItem(USER_KEY, JSON.stringify(data))
        }
      } catch (error) {
        if (!active || snapshot !== version.current) return
        if (axios.isAxiosError(error) && error.response?.status === 401) clearSession()
        else setSessionError('We could not reconnect to your account. Your saved session is still on this device. Please try again when connected.')
      } finally {
        if (active && snapshot === version.current) setLoading(false)
      }
    }
    void syncProfile()
    return () => { active = false }
  }, [token, clearSession])
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === TOKEN_KEY || event.key === USER_KEY || event.key === null) {
        version.current++
        setToken(localStorage.getItem(TOKEN_KEY))
        setUser(readStored<UserProfile | null>(USER_KEY, null))
        setSessionError('')
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  const login = useCallback(async (email: string, password: string) => {
    const { data } = await api.post<AccountSession>('/auth/login', { email: email.trim().toLowerCase(), password })
    acceptSession(data)
  }, [acceptSession])
  const register = useCallback(async (input: RegisterInput): Promise<RegistrationResult> => {
    const { data } = await api.post<AccountSession | RegistrationResult>('/auth/register', { fullName: input.fullName.trim(), email: input.email.trim().toLowerCase(), password: input.password })
    if ('verificationRequired' in data) return data
    acceptSession(data)
    return { verificationRequired: false }
  }, [acceptSession])
  const updateProfile = useCallback((profile: UserProfile) => { setUser(profile); localStorage.setItem(USER_KEY, JSON.stringify(profile)) }, [])
  const logout = useCallback(() => {
    const current = localStorage.getItem(TOKEN_KEY), refreshToken = localStorage.getItem(REFRESH_KEY)
    if (current && !current.startsWith('demo:')) void api.post('/auth/logout', { refreshToken: refreshToken || undefined }, { headers: { Authorization: `Bearer ${current}` } }).catch(() => {})
    clearSession()
  }, [clearSession])
  const value = useMemo(() => ({ token, user, loading, sessionError, login, register, acceptSession, logout, updateProfile }), [token, user, loading, sessionError, login, register, acceptSession, logout, updateProfile])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
