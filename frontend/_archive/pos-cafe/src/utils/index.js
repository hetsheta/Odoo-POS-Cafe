import { clsx } from 'clsx'

export const cn = (...args) => clsx(args)

export const formatCurrency = (amount, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount)

export const formatDateTime = (iso) =>
  new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))

export const formatTime = (iso) =>
  new Intl.DateTimeFormat('en-IN', { timeStyle: 'short' }).format(new Date(iso))

export const genOrderNumber = () =>
  'ORD-' + Math.random().toString(36).substring(2, 8).toUpperCase()

export const statusColor = (status) => {
  const map = {
    open:             'bg-blue-50 text-blue-700',
    sent_to_kitchen:  'bg-amber-50 text-amber-700',
    paid:             'bg-green-50 text-green-700',
    cancelled:        'bg-red-50 text-red-600',
    free:             'bg-green-50 text-green-700',
    occupied:         'bg-orange-50 text-orange-700',
    reserved:         'bg-purple-50 text-purple-700',
    to_cook:          'bg-blue-50 text-blue-700',
    preparing:        'bg-amber-50 text-amber-700',
    completed:        'bg-green-50 text-green-700',
  }
  return map[status] || 'bg-gray-50 text-gray-600'
}

export const PRODUCT_EMOJIS = {
  Food: '🍽️', Beverages: '☕', Desserts: '🍰', Starters: '🥗', default: '📦',
}
