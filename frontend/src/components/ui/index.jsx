import { cn } from '@/utils'
import { X, Loader2 } from 'lucide-react'

// Button
export function Button({ children, variant = 'default', size = 'md', className, loading, ...props }) {
  const base = 'btn-base select-none'
  const variants = {
    default:  'border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 focus:ring-gray-300',
    primary:  'border border-brand-400 bg-brand-400 text-white hover:bg-brand-600 focus:ring-brand-400/30',
    danger:   'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 focus:ring-red-300',
    ghost:    'border-transparent bg-transparent text-gray-500 hover:bg-gray-100 focus:ring-gray-200',
    success:  'border border-green-200 bg-green-50 text-green-700 hover:bg-green-100 focus:ring-green-200',
  }
  const sizes = {
    xs: 'px-2.5 py-1 text-xs rounded-md',
    sm: 'px-3 py-1.5 text-xs rounded-lg',
    md: 'px-4 py-2 text-sm rounded-lg',
    lg: 'px-5 py-2.5 text-sm rounded-xl',
    xl: 'px-6 py-3 text-base rounded-xl',
  }
  return (
    <button className={cn(base, variants[variant], sizes[size], className)} disabled={loading} {...props}>
      {loading && <Loader2 size={14} className="animate-spin" />}
      {children}
    </button>
  )
}

// Badge
export function Badge({ children, variant = 'default', className }) {
  const variants = {
    default:  'bg-gray-100 text-gray-600',
    success:  'bg-green-50 text-green-700',
    warning:  'bg-amber-50 text-amber-700',
    danger:   'bg-red-50 text-red-600',
    info:     'bg-blue-50 text-blue-700',
    brand:    'bg-brand-50 text-brand-600',
    purple:   'bg-purple-50 text-purple-700',
  }
  return (
    <span className={cn('badge', variants[variant], className)}>
      {children}
    </span>
  )
}

// Input
export function Input({ label, error, className, ...props }) {
  return (
    <div className="space-y-1">
      {label && <label className="block text-xs font-medium text-gray-600">{label}</label>}
      <input className={cn('input-base', error && 'border-red-300 focus:border-red-400 focus:ring-red-200', className)} {...props} />
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  )
}

// Select
export function Select({ label, error, className, children, ...props }) {
  return (
    <div className="space-y-1">
      {label && <label className="block text-xs font-medium text-gray-600">{label}</label>}
      <select className={cn('input-base', className)} {...props}>{children}</select>
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  )
}

// Textarea
export function Textarea({ label, error, className, ...props }) {
  return (
    <div className="space-y-1">
      {label && <label className="block text-xs font-medium text-gray-600">{label}</label>}
      <textarea className={cn('input-base resize-none', className)} {...props} />
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  )
}

// Modal
export function Modal({ open, onClose, title, children, size = 'md' }) {
  if (!open) return null
  const sizes = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg', xl: 'max-w-2xl' }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" />
      <div
        className={cn('relative flex max-h-[90vh] w-full flex-col rounded-2xl bg-white shadow-2xl', sizes[size])}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors">
            <X size={16} />
          </button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  )
}

// Spinner
export function Spinner({ size = 16, className }) {
  return <Loader2 size={size} className={cn('animate-spin text-gray-400', className)} />
}

// Empty state
export function Empty({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      {Icon && (
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gray-100 text-gray-400">
          <Icon size={24} strokeWidth={1.5} />
        </div>
      )}
      <p className="text-sm font-medium text-gray-700">{title}</p>
      {description && <p className="mt-1 text-xs text-gray-400">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

// Page header
export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex items-start justify-between border-b border-gray-100 bg-white px-6 py-4">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="mt-0.5 text-xs text-gray-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}

// Stat card
export function StatCard({ label, value, sub, icon: Icon, color = 'brand' }) {
  const colors = {
    brand:  'bg-brand-50 text-brand-600',
    green:  'bg-green-50 text-green-600',
    blue:   'bg-blue-50 text-blue-600',
    purple: 'bg-purple-50 text-purple-600',
    amber:  'bg-amber-50 text-amber-600',
  }
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-gray-400">{label}</p>
          <p className="mt-1.5 text-2xl font-semibold text-gray-900">{value}</p>
          {sub && <p className="mt-1 text-xs text-gray-400">{sub}</p>}
        </div>
        {Icon && (
          <div className={cn('flex h-9 w-9 items-center justify-center rounded-xl', colors[color])}>
            <Icon size={18} strokeWidth={1.5} />
          </div>
        )}
      </div>
    </div>
  )
}

// Toggle switch
export function Toggle({ checked, onChange, label }) {
  return (
    <label className="flex cursor-pointer items-center gap-2">
      <div
        className={cn('relative h-5 w-9 rounded-full transition-colors', checked ? 'bg-brand-400' : 'bg-gray-200')}
        onClick={() => onChange(!checked)}
      >
        <span className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-4' : 'translate-x-0.5')} />
      </div>
      {label && <span className="text-xs text-gray-600">{label}</span>}
    </label>
  )
}
