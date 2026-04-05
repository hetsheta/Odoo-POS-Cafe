import { useState } from 'react'
import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ShoppingCart, Monitor, ChefHat, BarChart2, Package,
  Layers, History, CreditCard, LogOut, User, Wifi, Users, CalendarDays, Settings, ChevronDown
} from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { useSession } from '@/hooks/useSession'
import { ordersApi, sessionsApi } from '@/api'
import { cn, formatCurrency, formatDateTime } from '@/utils'
import { useCartStore } from '@/store/cartStore'
import odooLogo from '@/assets/odoo-logo-current.png'

const PRIMARY_NAV = [
  { to: '/dashboard', icon: BarChart2, label: 'Dashboard' },
  { to: '/pos', icon: Monitor, label: 'POS Terminal' },
  { to: '/kds', icon: ChefHat, label: 'Kitchen Display' },
]

const MANAGEMENT_NAV = [
  { to: '/products', icon: Package, label: 'Products' },
  { to: '/floors', icon: Layers, label: 'Floors & Tables' },
  { to: '/customers', icon: Users, label: 'Customers' },
  { to: '/bookings', icon: CalendarDays, label: 'Bookings' },
]

const TOOLS_NAV = [
  { to: '/store-settings', icon: Settings, label: 'Store Settings' },
  { to: '/sessions', icon: History, label: 'Sessions' },
  { to: '/payment-methods', icon: CreditCard, label: 'Payment Methods' },
]

export default function AppLayout() {
  const { user, logout } = useAuthStore()
  const { session, openSession, closeSession, isOpening } = useSession()
  const navigate = useNavigate()
  const [showMoreTools, setShowMoreTools] = useState(false)
  const itemCount = useCartStore((s) => s.itemCount)
  const { data: sessionOrders = [] } = useQuery({
    queryKey: ['orders', 'session-sidebar', session?.id],
    queryFn: () => ordersApi.list({ session_id: session.id }),
    enabled: Boolean(session?.id),
    refetchInterval: 10000,
  })
  const { data: allSessions = [] } = useQuery({
    queryKey: ['sessions', 'sidebar-history'],
    queryFn: sessionsApi.all,
    refetchInterval: 10000,
  })

  const liveSales = sessionOrders
    .filter((order) => order.status === 'paid')
    .reduce((sum, order) => sum + (order.payment?.amount || 0), 0)
  const lastClosedSession = allSessions.find((item) => !item.is_open && item.closed_at)

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      {/* Sidebar */}
      <aside className="flex w-56 flex-col border-r border-gray-100 bg-white">
        {/* Logo */}
        <div className="flex h-14 items-center gap-2.5 border-b border-gray-100 px-4">
          <img src={odooLogo} alt="Odoo Cafe logo" className="h-12 w-auto flex-shrink-0" />
          <div>
            <p className="text-sm font-semibold leading-none text-gray-900">Odoo Cafe</p>
            <p className="mt-0.5 text-[10px] text-gray-400">Restaurant System</p>
          </div>
        </div>

        {/* Session status */}
        <div className="border-b border-gray-100 p-3">
          {session ? (
            <div className="rounded-lg bg-green-50 p-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-green-500" />
                  <span className="text-xs font-medium text-green-700">Session #{session.id}</span>
                </div>
                <button
                  onClick={() => closeSession(session.id)}
                  className="text-[10px] text-green-600 hover:text-green-800 transition-colors"
                >
                  Close
                </button>
              </div>
              <p className="mt-1 text-[10px] text-green-600">
                Sales: {formatCurrency(liveSales)}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {lastClosedSession && (
                <div className="rounded-lg bg-gray-50 p-2.5">
                  <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-gray-400">Last closed</p>
                  <p className="mt-1 text-[11px] font-medium text-gray-700">
                    {formatDateTime(lastClosedSession.closed_at)}
                  </p>
                  <p className="mt-1 text-[10px] text-gray-500">
                    Last sale: {formatCurrency(lastClosedSession.closing_sale_amount || 0)}
                  </p>
                </div>
              )}
              <button
                onClick={openSession}
                disabled={isOpening}
                className="w-full rounded-lg bg-brand-400 py-2 text-xs font-medium text-white hover:bg-brand-600 transition-colors disabled:opacity-60"
              >
                {isOpening ? 'Opening…' : 'Open Session'}
              </button>
            </div>
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto p-2 py-3">
          <SidebarSection title="Operations" items={PRIMARY_NAV} itemCount={itemCount} />
          <SidebarSection title="Management" items={MANAGEMENT_NAV} />

          <div className="mt-4">
            <button
              onClick={() => setShowMoreTools((current) => !current)}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-gray-400 transition-colors hover:bg-gray-50 hover:text-gray-600"
            >
              <span>More Tools</span>
              <ChevronDown size={14} className={cn('transition-transform', showMoreTools && 'rotate-180')} />
            </button>
            {showMoreTools && (
              <div className="mt-1">
                <SidebarLinks items={TOOLS_NAV} />
              </div>
            )}
          </div>
        </nav>

        {/* Customer display link */}
        <div className="border-t border-gray-100 p-3">
          <button
            onClick={() => window.open('/customer-display', '_blank', 'width=800,height=500')}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-gray-400 hover:bg-gray-50 hover:text-gray-600 transition-all"
          >
            <Wifi size={13} /> Customer Display
          </button>
        </div>

        {/* User footer */}
        <div className="border-t border-gray-100 p-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-xs font-medium text-gray-600">
              {user?.name?.charAt(0)?.toUpperCase() || <User size={13} />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="truncate text-xs font-medium text-gray-800">{user?.name}</p>
              <p className="truncate text-[10px] capitalize text-gray-400">{user?.role}</p>
            </div>
            <button
              onClick={() => { logout(); navigate('/login') }}
              className="text-gray-400 hover:text-red-500 transition-colors"
              title="Logout"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex flex-1 flex-col overflow-hidden">
        <Outlet />
      </main>
    </div>
  )
}

function SidebarSection({ title, items, itemCount = 0 }) {
  return (
    <div className="mb-4">
      <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-gray-400">{title}</p>
      <SidebarLinks items={items} itemCount={itemCount} />
    </div>
  )
}

function SidebarLinks({ items, itemCount = 0 }) {
  return items.map(({ to, icon: Icon, label }) => (
    <NavLink
      key={to}
      to={to}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-all duration-100',
          isActive
            ? 'bg-brand-50 font-medium text-brand-600'
            : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon size={15} strokeWidth={isActive ? 2.5 : 2} />
          <span>{label}</span>
          {to === '/pos' && itemCount > 0 && (
            <span className="ml-auto flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-400 px-1 text-[10px] font-bold text-white">
              {itemCount}
            </span>
          )}
        </>
      )}
    </NavLink>
  ))
}
