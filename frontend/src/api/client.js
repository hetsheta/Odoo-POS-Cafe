import axios from 'axios'
import { useAuthStore } from '@/store/authStore'

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res.data,
  (err) => {
    const requestUrl = err.config?.url || ''
    const isPublicAuthRequest =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/signup') ||
      requestUrl.includes('/auth/forgot-password')
    const isPublicSelfOrderRequest =
      requestUrl.includes('/self-order/menu/') ||
      requestUrl.includes('/self-order/orders') ||
      requestUrl.includes('/self-order/tokens/') ||
      requestUrl.includes('/self-order/orders/')

    if (err.response?.status === 401 && !isPublicAuthRequest && !isPublicSelfOrderRequest) {
      useAuthStore.getState().logout()
      window.location.href = '/login'
    }
    return Promise.reject(err.response?.data?.detail || 'Something went wrong')
  }
)

export default api
