import api from './client'

// Auth
export const authApi = {
  signup: (data) => api.post('/auth/signup', data),
  login:  (data) => api.post('/auth/login', data),
  me:     ()     => api.get('/auth/me'),
}

// Products
export const productsApi = {
  list:           ()          => api.get('/products'),
  get:            (id)        => api.get(`/products/${id}`),
  create:         (data)      => api.post('/products', data),
  update:         (id, data)  => api.put(`/products/${id}`, data),
  remove:         (id)        => api.delete(`/products/${id}`),
  listCategories: ()          => api.get('/products/categories'),
  createCategory: (data)      => api.post('/products/categories', data),
}

// Floors & Tables
export const floorsApi = {
  list:          ()                    => api.get('/floors'),
  create:        (data)                => api.post('/floors', data),
  remove:        (id)                  => api.delete(`/floors/${id}`),
  addTable:      (floorId, data)       => api.post(`/floors/${floorId}/tables`, data),
  updateStatus:  (tableId, status)     => api.put(`/floors/tables/${tableId}/status?status=${status}`),
  deleteTable:   (tableId)             => api.delete(`/floors/tables/${tableId}`),
}

// Sessions
export const sessionsApi = {
  open:    ()          => api.post('/sessions/open'),
  close:   (id)        => api.post(`/sessions/${id}/close`),
  current: ()          => api.get('/sessions/current'),
  all:     ()          => api.get('/sessions/all'),
}

// Payment Methods
export const paymentMethodsApi = {
  list:   ()     => api.get('/sessions/payment-methods'),
  create: (data) => api.post('/sessions/payment-methods', data),
  toggle: (id)   => api.put(`/sessions/payment-methods/${id}/toggle`),
}

// Orders
export const ordersApi = {
  list:          (params)     => api.get('/orders', { params }),
  get:           (id)         => api.get(`/orders/${id}`),
  create:        (data)       => api.post('/orders', data),
  updateItems:   (id, data)   => api.put(`/orders/${id}/items`, data),
  sendToKitchen: (id)         => api.post(`/orders/${id}/send-to-kitchen`),
  cancel:        (id)         => api.delete(`/orders/${id}`),
}

// Payments
export const paymentsApi = {
  process:    (data)     => api.post('/payments', data),
  getByOrder: (orderId)  => api.get(`/payments/order/${orderId}`),
  qrCode:     (upiId, amount) => api.get(`/payments/qr/${upiId}?amount=${amount}`),
}

// KDS
export const kdsApi = {
  list:    ()          => api.get('/kds'),
  advance: (id, status) => api.put(`/kds/${id}/status?status=${status}`),
  markItem:(id, itemId) => api.put(`/kds/${id}/items/${itemId}/prepared`),
}

// Reports
export const reportsApi = {
  summary: (params) => api.get('/reports/summary', { params }),
  export:  (format, params) => api.get(`/reports/export/${format}`, { params, responseType: 'blob' }),
}
