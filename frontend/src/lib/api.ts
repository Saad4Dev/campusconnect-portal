import axios from 'axios'
import { demoAdapter } from './demoService'
export const api=axios.create({baseURL:'/api',timeout:15000})
api.interceptors.request.use(config=>{
 const token=localStorage.getItem('campusconnect_token')
 if(token?.startsWith('demo:')||localStorage.getItem('campusconnect_guest_entry')==='1')config.adapter=demoAdapter
 else if(token)config.headers.Authorization=`Bearer ${token}`
 return config
})
let refreshing:Promise<string>|null=null
api.interceptors.response.use(r=>r,async error=>{
 const request=error.config
 if(error.response?.status===401&&request&&!request._retried&&!['/auth/login','/auth/register','/auth/refresh','/auth/recover'].includes(request.url)){
  const refreshToken=localStorage.getItem('campusconnect_refresh')
  if(refreshToken){
   request._retried=true
   refreshing??=axios.post('/api/auth/refresh',{refreshToken}).then(({data})=>{localStorage.setItem('campusconnect_token',data.token);localStorage.setItem('campusconnect_refresh',data.refreshToken);return data.token}).finally(()=>{refreshing=null})
   request.headers.Authorization=`Bearer ${await refreshing}`
   return api(request)
  }
 }
 if(error.response?.data?.message)error.message=error.response.data.message
 return Promise.reject(error)
})
