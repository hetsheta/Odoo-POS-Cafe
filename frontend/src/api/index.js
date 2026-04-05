import api from './client'

// Auth
export const authApi = {
  signup:           (data) => api.post('/auth/signup', data),
  login:            (data) => api.post('/auth/login', data),
  requestResetOtp:  (data) => api.post('/auth/forgot-password/request-otp', data),
  resetWithOtp:     (data) => api.post('/auth/forgot-password/reset', data),
  me:               ()     => api.get('/auth/me'),
}

// Products
export const productsApi = {
  list:           (includeInactive = false) => api.get('/products', { params: { include_inactive: includeInactive } }),
  get:            (id)        => api.get(`/products/${id}`),
  create:         (data)      => api.post('/products', data),
  update:         (id, data)  => api.put(`/products/${id}`, data),
  toggleAvailability: (id, isActive) => api.put(`/products/${id}/availability?is_active=${isActive}`),
  remove:         (id)        => api.delete(`/products/${id}`),
  listCategories: ()          => api.get('/products/categories'),
  createCategory: (data)      => api.post('/products/categories', data),
}

// Floors & Tables
export const floorsApi = {
  list:          ()                    => api.get('/floors'),
  create:        (data)                => api.post('/floors', data),
  update:        (id, data)            => api.put(`/floors/${id}`, data),
  duplicate:     (id)                  => api.post(`/floors/${id}/duplicate`),
  remove:        (id)                  => api.delete(`/floors/${id}`),
  addTable:      (floorId, data)       => api.post(`/floors/${floorId}/tables`, data),
  updateStatus:  (tableId, status)     => api.put(`/floors/tables/${tableId}/status?status=${status}`),
  bulkStatus:    (data)                => api.put('/floors/tables/bulk-status', data),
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
  receipt:    (orderId)  => api.get(`/payments/receipt/${orderId}`, { responseType: 'blob' }),
  emailReceipt: (orderId, data) => api.post(`/payments/receipt/${orderId}/email`, data),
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

// Self-order
export const selfOrderApi = {
  listTokens:   () => api.get('/self-order/tokens'),
  createToken:  (data) => api.post('/self-order/tokens', data),
  getQr:        (tokenId) => api.get(`/self-order/tokens/${tokenId}/qr`),
  getMenu:      (token) => api.get(`/self-order/menu/${token}`),
  placeOrder:   (data) => api.post('/self-order/orders', data),
  getOrderStatus: (orderId, token) => api.get(`/self-order/orders/${orderId}/status`, { params: { token } }),
}

// Customers
export const customersApi = {
  list:     () => api.get('/customers'),
  create:   (data) => api.post('/customers', data),
  update:   (id, data) => api.put(`/customers/${id}`, data),
  remove:   (id) => api.delete(`/customers/${id}`),
  orders:   (id) => api.get(`/customers/${id}/orders`),
}

// Bookings
export const bookingsApi = {
  list:         (params) => api.get('/bookings', { params }),
  create:       (data) => api.post('/bookings', data),
  update:       (id, data) => api.put(`/bookings/${id}`, data),
  updateStatus: (id, status) => api.put(`/bookings/${id}/status`, { status }),
  remove:       (id) => api.delete(`/bookings/${id}`),
}

// Store settings
export const settingsApi = {
  public: () => api.get('/settings/public'),
  get:    () => api.get('/settings'),
  update: (data) => api.put('/settings', data),
}
