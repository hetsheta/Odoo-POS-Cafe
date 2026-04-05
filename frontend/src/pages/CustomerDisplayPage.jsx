import { useEffect, useMemo, useState } from 'react'
import { CheckCircle, Clock, QrCode } from 'lucide-react'

import odooLogo from '@/assets/odoo-logo-current.png'
import { formatCurrency, formatLongDate } from '@/utils'

function DisplayShell({ left, right }) {
  return (
    <div className="min-h-screen bg-[#eef1f4] px-5 py-4 text-slate-900">
      <div className="grid min-h-[calc(100vh-2rem)] grid-cols-[280px_1fr] overflow-hidden rounded-[28px] border border-slate-300 bg-white shadow-[0_18px_48px_rgba(15,23,42,0.08)]">
        <aside className="flex flex-col justify-between border-r border-slate-300 bg-[#f7f9fb] p-7">
          {left}
        </aside>
        <main className="flex flex-col bg-[#fbfcfd] p-8">
          {right}
        </main>
      </div>
    </div>
  )
}

function DisplayLeftPanel() {
  return (
    <>
      <div>
        <div className="inline-flex rounded-[18px] border-2 border-red-400 bg-white px-4 py-2 shadow-sm">
          <img src={odooLogo} alt="Odoo Cafe logo" className="h-10 w-auto" />
        </div>

        <div className="mt-20">
          <p className="max-w-[180px] text-[2rem] font-medium leading-[1.25] text-slate-700">
            Welcome to
            <br />
            <span className="text-slate-950">Odoo Cafe</span>
          </p>
          <p className="mt-5 max-w-[190px] text-sm leading-7 text-slate-500">
            Your live order summary will appear here as items are added from the POS.
          </p>
        </div>
      </div>

      <div className="space-y-3 text-slate-500">
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.25em]">
          <Clock size={14} />
          <span>{formatLongDate()}</span>
        </div>
        <p className="text-base font-medium">Powered by Odoo</p>
      </div>
    </>
  )
}

function LineItem({ item }) {
  const title = item.name || item.product_name
  const amount = (item.price || item.unit_price || 0) * item.quantity

  return (
    <div className="grid grid-cols-[70px_1fr_140px] items-center gap-5 py-4">
      <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl bg-slate-200 shadow-inner">
        {item.image_url ? (
          <img src={item.image_url} alt={title} className="h-full w-full object-cover" />
        ) : (
          <QrCode size={24} className="text-slate-400" />
        )}
      </div>
      <div>
        <p className="text-[2rem] font-medium leading-none text-slate-800">
          {item.quantity} x {title}
        </p>
        {item.variantInfo && <p className="mt-2 text-sm text-slate-500">{item.variantInfo}</p>}
      </div>
      <p className="text-right text-[2rem] font-medium text-slate-800">{formatCurrency(amount)}</p>
    </div>
  )
}

function Summary({ subtotal, tax, total, highlight = false }) {
  return (
    <div className="ml-auto mt-8 w-full max-w-[420px] space-y-4 border-t border-slate-300 pt-6">
      <div className="flex items-center justify-between text-[2rem] text-slate-700">
        <span>Sub Total:</span>
        <span>{formatCurrency(subtotal)}</span>
      </div>
      <div className="flex items-center justify-between text-[2rem] text-slate-700">
        <span>Tax:</span>
        <span>{formatCurrency(tax)}</span>
      </div>
      <div className={`flex items-center justify-between text-[2.25rem] font-semibold ${highlight ? 'text-brand-500' : 'text-slate-900'}`}>
        <span>Total:</span>
        <span>{formatCurrency(total)}</span>
      </div>
    </div>
  )
}

export default function CustomerDisplayPage() {
  const [order, setOrder] = useState(null)
  const [status, setStatus] = useState('idle')
  const [paymentRequest, setPaymentRequest] = useState(null)

  useEffect(() => {
    const channel = new BroadcastChannel('pos-customer-display')
    channel.onmessage = (e) => {
      if (e.data.type === 'order_update') {
        setOrder(e.data.order)
        setPaymentRequest(null)
        setStatus('idle')
      }
      if (e.data.type === 'payment_request') {
        setPaymentRequest(e.data.payment)
        if (e.data.payment?.order) {
          setOrder({
            order_number: 'Current order',
            ...e.data.payment.order,
          })
        }
        setStatus('awaiting_payment')
      }
      if (e.data.type === 'payment_confirmed') setStatus('paid')
      if (e.data.type === 'order_cleared') {
        setOrder(null)
        setPaymentRequest(null)
        setStatus('idle')
      }
    }
    return () => channel.close()
  }, [])

  const subtotal = useMemo(
    () => order?.items?.reduce((sum, item) => sum + (item.price || item.unit_price || 0) * item.quantity, 0) || 0,
    [order]
  )
  const tax = useMemo(() => {
    if (paymentRequest?.amount) return Math.max(paymentRequest.amount - subtotal, 0)
    return subtotal * 0.05
  }, [paymentRequest?.amount, subtotal])
  const total = paymentRequest?.amount || subtotal + tax

  return (
    <DisplayShell
      left={<DisplayLeftPanel />}
      right={
        status === 'paid' ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="flex h-28 w-28 items-center justify-center rounded-full bg-green-100 text-green-600 shadow-sm">
              <CheckCircle size={56} />
            </div>
            <p className="mt-8 text-5xl font-semibold text-slate-900">Payment confirmed</p>
            <p className="mt-3 text-xl text-slate-500">Thank you for dining with us.</p>
            <p className="mt-10 text-4xl font-semibold text-brand-500">{formatCurrency(total)}</p>
          </div>
        ) : status === 'awaiting_payment' && paymentRequest?.qr_base64 ? (
          <div className="grid h-full grid-cols-[1fr_360px] gap-8">
            <div className="flex flex-col">
              <div className="border-b border-slate-200 pb-4">
                <p className="text-sm uppercase tracking-[0.3em] text-slate-400">Ready for payment</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900">Scan to pay</p>
              </div>
              <div className="mt-3 flex-1 divide-y divide-slate-200">
                {order?.items?.map((item, index) => <LineItem key={index} item={item} />)}
              </div>
              <Summary subtotal={subtotal} tax={tax} total={total} highlight />
            </div>

            <div className="flex flex-col items-center justify-center rounded-[28px] border border-slate-200 bg-white px-8 py-10 text-center shadow-sm">
              <img src={paymentRequest.qr_base64} alt="UPI QR" className="h-64 w-64 rounded-[24px] border border-slate-200 bg-white p-3" />
              <p className="mt-6 text-2xl font-semibold text-slate-900">{formatCurrency(total)}</p>
              <p className="mt-2 text-sm uppercase tracking-[0.25em] text-slate-400">{paymentRequest.method}</p>
              <p className="mt-3 text-base text-slate-500">{paymentRequest.upi_id}</p>
            </div>
          </div>
        ) : order ? (
          <div className="flex h-full flex-col">
            <div className="border-b border-slate-200 pb-4">
              <p className="text-sm uppercase tracking-[0.3em] text-slate-400">Live order</p>
              <p className="mt-2 text-3xl font-semibold text-slate-900">{order.order_number || 'Current order'}</p>
            </div>

            <div className="mt-3 flex-1 divide-y divide-slate-200">
              {order.items?.map((item, index) => <LineItem key={index} item={item} />)}
            </div>

            <Summary subtotal={subtotal} tax={tax} total={total} />
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-slate-200 text-slate-500">
              <Clock size={40} />
            </div>
            <p className="mt-8 text-4xl font-semibold text-slate-900">Waiting for order</p>
            <p className="mt-3 max-w-lg text-xl leading-8 text-slate-500">
              Items added at the POS will appear here instantly for the customer to review.
            </p>
          </div>
        )
      }
    />
  )
}
