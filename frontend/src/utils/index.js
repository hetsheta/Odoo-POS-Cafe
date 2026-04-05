import { clsx } from 'clsx'

export const cn = (...args) => clsx(args)
export const INDIAN_TIMEZONE = 'Asia/Kolkata'

function parseApiDate(value) {
  if (!value) return new Date(NaN)
  if (value instanceof Date) return value
  if (typeof value === 'string' && !/[zZ]|[+-]\d{2}:\d{2}$/.test(value)) {
    return new Date(`${value}Z`)
  }
  return new Date(value)
}

export const formatCurrency = (amount, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount)

export const formatDateTime = (iso) =>
  new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: INDIAN_TIMEZONE }).format(parseApiDate(iso))

export const formatTime = (iso) =>
  new Intl.DateTimeFormat('en-IN', { timeStyle: 'short', timeZone: INDIAN_TIMEZONE }).format(parseApiDate(iso))

export const formatHourBucket = (iso) =>
  new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    hour12: false,
    timeZone: INDIAN_TIMEZONE,
  }).format(parseApiDate(iso))

export const formatLongDate = (iso = new Date()) =>
  new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: INDIAN_TIMEZONE }).format(parseApiDate(iso))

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
