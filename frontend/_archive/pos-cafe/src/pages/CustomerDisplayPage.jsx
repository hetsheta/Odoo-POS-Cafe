import { useEffect, useState } from 'react'
import { ShoppingCart, CheckCircle, Clock } from 'lucide-react'
import { formatCurrency } from '@/utils'

// This page is opened in a new window via the sidebar button.
// In production, connect it to a shared state or WebSocket.
export default function CustomerDisplayPage() {
  const [order, setOrder] = useState(null)
  const [status, setStatus] = useState('idle') // idle | pending | paid

  // In production, listen on a broadcast channel or WebSocket for order updates
  useEffect(() => {
    const channel = new BroadcastChannel('pos-customer-display')
    channel.onmessage = (e) => {
      if (e.data.type === 'order_update') setOrder(e.data.order)
      if (e.data.type === 'payment_confirmed') setStatus('paid')
      if (e.data.type === 'order_cleared') { setOrder(null); setStatus('idle') }
    }
    return () => channel.close()
  }, [])

  const total = order?.items?.reduce((s, i) => s + i.price * i.quantity, 0) || 0

  return (
    <div className="flex min-h-screen flex-col bg-gray-900 text-white font-sans">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-8 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-400">
            <ShoppingCart size={18} strokeWidth={2.5} />
          </div>
          <div>
            <p className="text-base font-semibold">POS Cafe</p>
            <p className="text-xs text-gray-400">Customer Display</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs text-gray-500">{new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}</p>
          <Clock size={16} className="ml-auto mt-1 text-gray-600" />
        </div>
      </div>

      {/* Main content */}
      <div className="flex flex-1 flex-col items-center justify-center px-8 py-12">
        {status === 'paid' ? (
          <div className="text-center">
            <CheckCircle size={64} className="mx-auto mb-6 text-green-400" />
            <p className="text-3xl font-semibold">Payment confirmed!</p>
            <p className="mt-2 text-gray-400">Thank you for dining with us.</p>
            <p className="mt-6 text-lg text-gray-300">Total paid: {formatCurrency(total * 1.05)}</p>
          </div>
        ) : order ? (
          <div className="w-full max-w-lg">
            <div className="mb-6 text-center">
              <p className="text-xs text-gray-400 uppercase tracking-widest">Your order</p>
              <p className="mt-1 text-xl font-medium">{order.order_number}</p>
            </div>

            {/* Items */}
            <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">
              <div className="divide-y divide-white/10">
                {order.items?.map((item, i) => (
                  <div key={i} className="flex items-center justify-between px-6 py-4">
                    <div>
                      <p className="text-sm font-medium">{item.name || item.product_name}</p>
                      {item.variantInfo && <p className="text-xs text-gray-400">{item.variantInfo}</p>}
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-gray-400">×{item.quantity}</p>
                      <p className="text-sm font-medium">{formatCurrency(item.price * item.quantity)}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t border-white/10 px-6 py-4">
                <div className="flex justify-between text-sm text-gray-400">
                  <span>Subtotal</span><span>{formatCurrency(total)}</span>
                </div>
                <div className="flex justify-between text-sm text-gray-400 mt-1">
                  <span>GST (5%)</span><span>{formatCurrency(total * 0.05)}</span>
                </div>
                <div className="mt-3 flex justify-between border-t border-white/10 pt-3 text-xl font-semibold">
                  <span>Total</span>
                  <span className="text-brand-400">{formatCurrency(total * 1.05)}</span>
                </div>
              </div>
            </div>

            <p className="mt-6 text-center text-sm text-gray-500">Please proceed to the counter for payment</p>
          </div>
        ) : (
          <div className="text-center">
            <div className="mb-6 text-6xl">☕</div>
            <p className="text-2xl font-light text-gray-300">Welcome!</p>
            <p className="mt-2 text-sm text-gray-500">Your order will appear here</p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-white/10 px-8 py-4 text-center">
        <p className="text-xs text-gray-600">Thank you for choosing POS Cafe · Powered by Odoo POS</p>
      </div>
    </div>
  )
}
