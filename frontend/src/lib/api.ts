import axios from 'axios'
import { demoAdapter } from './demoService'
export const api = axios.create({ baseURL: '/api', timeout: 15000 })
const publicAuth = new Set(['/auth/register', '/auth/recover', '/auth/resend', '/auth/verify', '/auth/session', '/auth/refresh'])
const noRefresh = new Set([...publicAuth, '/auth/login', '/auth/logout'])
api.interceptors.request.use(config => {
  const token = localStorage.getItem('campusconnect_token')
  const explicitAuthorization = config.headers.get('Authorization')
  if (!explicitAuthorization && !publicAuth.has(config.url || '') && (token?.startsWith('demo:') || localStorage.getItem('campusconnect_guest_entry') === '1')) config.adapter = demoAdapter
  else if (token && !explicitAuthorization && !publicAuth.has(config.url || '')) config.headers.Authorization = `Bearer ${token}`
  if (['/auth/register', '/auth/recover', '/auth/resend', '/admin/invitations'].includes(config.url || '')) config.timeout = 30000
  return config
})
let refreshing: Promise<string> | null = null
api.interceptors.response.use(r => r, async error => {
  const request = error.config
  const current = localStorage.getItem('campusconnect_token')
  if (error.response?.status === 401 && request && !request._retried && !noRefresh.has(request.url) && request.headers?.Authorization === `Bearer ${current}`) {
    const refreshToken = localStorage.getItem('campusconnect_refresh')
    if (refreshToken) {
      request._retried = true
      refreshing ??= axios.post('/api/auth/refresh', { refreshToken }).then(({ data }) => {
        // A response from a session that has since signed out must not restore it.
        if (localStorage.getItem('campusconnect_refresh') === refreshToken) {
          localStorage.setItem('campusconnect_token', data.token)
          localStorage.setItem('campusconnect_refresh', data.refreshToken)
        }
        return data.token
      }).finally(() => { refreshing = null })
      request.headers.Authorization = `Bearer ${await refreshing}`
      if (localStorage.getItem('campusconnect_token') !== request.headers.Authorization.slice(7)) return Promise.reject(error)
      return api(request)
    }
  }
  if (error.response?.data?.message) error.message = error.response.data.message
  else if (!error.response || error.response.status >= 500) error.message = 'Campus services are temporarily unavailable. Please try again shortly. Guest preview is still available.'
  return Promise.reject(error)
})
