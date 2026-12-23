import axios from 'axios'
import { DEMO_MODE, demoAdapter } from './demoService'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api',
  timeout: 10000,
  ...(DEMO_MODE ? { adapter: demoAdapter } : {}),
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('campusconnect_token')
  if (token && !token.startsWith('demo:')) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})
