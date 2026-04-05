import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, Clock3, CookingPot, Minus, Plus, QrCode, ShoppingBag, Wallet } from 'lucide-react'
import toast from 'react-hot-toast'

import { selfOrderApi, settingsApi } from '@/api'
import { Badge, Button, Empty, Input, Spinner, Textarea } from '@/components/ui'
import { cn, formatCurrency, formatDateTime, PRODUCT_EMOJIS } from '@/utils'

const normalizeCategoryId = (value) => (value == null || value === '' ? null : Number(value))
const getDraftKey = (token) => `self-order-draft:${token}`
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function SelfOrderPage() {
  const { token } = useParams()
  const [activeCategory, setActiveCategory] = useState('all')
  const [notes, setNotes] = useState('')
  const [items, setItems] = useState([])
  const [orderState, setOrderState] = useState(null)
  const [orderSnapshot, setOrderSnapshot] = useState(null)
  const [draftReady, setDraftReady] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [customerForm, setCustomerForm] = useState({
    customer_name: '',
    customer_phone: '',
    customer_email: '',
  })

  useEffect(() => {
    setDraftReady(false)
    if (!token) {
      setDraftReady(true)
      return
    }
    try {
      const raw = window.localStorage.getItem(getDraftKey(token))
      if (raw) {
        const draft = JSON.parse(raw)
        setItems(Array.isArray(draft.items) ? draft.items : [])
        setNotes(draft.notes || '')
        setCustomerForm({
          customer_name: draft.customer_name || '',
          customer_phone: draft.customer_phone || '',
          customer_email: draft.customer_email || '',
        })
        setOrderState(draft.orderState || null)
        setOrderSnapshot(draft.orderSnapshot || null)
      } else {
        resetDraftState(setItems, setNotes, setCustomerForm, setOrderState, setOrderSnapshot)
      }
    } catch {
      window.localStorage.removeItem(getDraftKey(token))
      resetDraftState(setItems, setNotes, setCustomerForm, setOrderState, setOrderSnapshot)
    } finally {
      setDraftReady(true)
    }
  }, [token])

  useEffect(() => {
    if (!token || !draftReady) return
    const payload = {
      items,
      notes,
      customer_name: customerForm.customer_name,
      customer_phone: customerForm.customer_phone,
      customer_email: customerForm.customer_email,
      orderState,
      orderSnapshot,
    }
    window.localStorage.setItem(getDraftKey(token), JSON.stringify(payload))
  }, [customerForm, draftReady, items, notes, orderSnapshot, orderState, token])

  const { data, isLoading, error } = useQuery({
    queryKey: ['self-order-menu', token],
    queryFn: () => selfOrderApi.getMenu(token),
    enabled: Boolean(token),
  })

  const { data: storeSettings } = useQuery({
    queryKey: ['store-settings-public'],
    queryFn: settingsApi.public,
  })

  const { data: trackedOrder, isLoading: trackingOrder } = useQuery({
    queryKey: ['self-order-status', orderState?.order_id, token],
    queryFn: () => selfOrderApi.getOrderStatus(orderState?.order_id, token),
    enabled: Boolean(orderState?.order_id && token),
    refetchInterval: 5000,
  })

  const filteredProducts = useMemo(() => {
    if (!data?.products) return []
    if (activeCategory === 'all') return data.products
    return data.products.filter((product) => normalizeCategoryId(product.category_id) === activeCategory)
  }, [activeCategory, data?.products])

  const totals = useMemo(() => {
    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
    const tax = items.reduce((sum, item) => sum + item.price * item.quantity * ((item.tax_percent || 0) / 100), 0)
    return { subtotal, tax, total: subtotal + tax }
  }, [items])

  const isCustomerReady = customerForm.customer_name.trim().length > 1

  const handlePlaceOrder = async () => {
    if (isSubmitting) return
    if (!token) {
      toast.error('Self-order link is invalid')
      return
    }
    if (!isCustomerReady) {
      toast.error('Enter your name before placing the order')
      return
    }
    if (items.length === 0) {
      toast.error('Add at least one item before placing the order')
      return
    }
    if (customerForm.customer_email.trim() && !EMAIL_PATTERN.test(customerForm.customer_email.trim())) {
      toast.error('Enter a valid email address or leave it empty')
      return
    }

    const payload = {
      token,
      customer_name: customerForm.customer_name.trim(),
      customer_phone: customerForm.customer_phone.trim() || null,
      customer_email: customerForm.customer_email.trim() || null,
      notes: notes || null,
      items: items.map((item) => ({
        product_id: item.id,
        quantity: item.quantity,
        variant_info: null,
      })),
    }

    const snapshot = {
      customer_name: payload.customer_name,
      customer_phone: payload.customer_phone,
      customer_email: payload.customer_email,
      notes: payload.notes,
      items: items.map((item) => ({
        id: item.id,
        product_id: item.id,
        product_name: item.name,
        quantity: item.quantity,
        unit_price: item.price,
        variant_info: null,
        tax_percent: item.tax_percent || 0,
      })),
      subtotal: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
      tax: items.reduce((sum, item) => sum + item.price * item.quantity * ((item.tax_percent || 0) / 100), 0),
    }

    try {
      setIsSubmitting(true)
      const response = await selfOrderApi.placeOrder(payload)
      toast.success('Order placed successfully')
      setOrderSnapshot(snapshot)
      setItems([])
      setNotes('')
      setCustomerForm({ customer_name: '', customer_phone: '', customer_email: '' })
      setOrderState(response)
    } catch (message) {
      toast.error(message || 'Failed to place order')
    } finally {
      setIsSubmitting(false)
    }
  }

  const addItem = (product) => {
    setItems((current) => {
      const existing = current.find((item) => item.id === product.id)
      if (existing) {
        return current.map((item) => (item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item))
      }
      return [...current, { ...product, quantity: 1 }]
    })
  }

  const updateQuantity = (productId, nextQuantity) => {
    setItems((current) => {
      if (nextQuantity <= 0) return current.filter((item) => item.id !== productId)
      return current.map((item) => (item.id === productId ? { ...item, quantity: nextQuantity } : item))
    })
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <Spinner size={28} />
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 p-6">
        <div className="card max-w-md p-8">
          <Empty icon={QrCode} title="Link not available" description={error || 'This self-order link is invalid or inactive.'} />
        </div>
      </div>
    )
  }

  if (orderState) {
    return (
      <PlacedOrderState
        data={data}
        orderState={orderState}
        orderSnapshot={orderSnapshot}
        trackedOrder={trackedOrder}
        trackingOrder={trackingOrder}
        onPlaceAnother={() => {
          setOrderState(null)
          setOrderSnapshot(null)
        }}
      />
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col lg:flex-row">
        <div className="flex-1 p-5 sm:p-6">
          <div className="mb-6 rounded-3xl bg-white p-6 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-[0.25em] text-brand-400">Self order</p>
            <h1 className="mt-2 text-3xl font-semibold text-gray-900">{storeSettings?.store_name || 'Odoo Cafe'} · Table {data.table.table_number}</h1>
            <p className="mt-2 text-sm text-gray-500">{storeSettings?.welcome_message || 'Browse the menu, add items, and send your order directly to the kitchen.'}</p>
            {storeSettings?.primary_note && <p className="mt-2 text-xs font-medium text-brand-500">{storeSettings.primary_note}</p>}
          </div>

          <div className="mb-5 flex gap-2 overflow-x-auto">
            <button
              onClick={() => setActiveCategory('all')}
              className={cn(
                'whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-all',
                activeCategory === 'all' ? 'bg-brand-400 text-white' : 'bg-white text-gray-500 hover:bg-gray-100'
              )}
            >
              All items
            </button>
            {data.categories.map((category) => (
              <button
                key={category.id}
                onClick={() => setActiveCategory(category.id)}
                className={cn(
                  'whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-all',
                  activeCategory === category.id ? 'bg-brand-400 text-white' : 'bg-white text-gray-500 hover:bg-gray-100'
                )}
              >
                {category.name}
              </button>
            ))}
          </div>

          {filteredProducts.length === 0 ? (
            <div className="card p-8">
              <Empty icon={ShoppingBag} title="No products" description="This table menu does not have active products yet." />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredProducts.map((product) => {
                const category = data.categories.find((item) => item.id === normalizeCategoryId(product.category_id))
                const qty = items.find((item) => item.id === product.id)?.quantity || 0
                return (
                  <div key={product.id} className="card overflow-hidden p-0">
                    <div className="aspect-square bg-gray-50">
                      {product.image_url ? (
                        <img src={product.image_url} alt={product.name} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-6xl">
                          {PRODUCT_EMOJIS[category?.name] || PRODUCT_EMOJIS.default}
                        </div>
                      )}
                    </div>
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h2 className="text-base font-semibold text-gray-900">{product.name}</h2>
                          <p className="mt-1 text-xs text-gray-400">{category?.name || 'Menu item'} · {product.unit}</p>
                        </div>
                        <span className="text-sm font-semibold text-brand-500">{formatCurrency(product.price)}</span>
                      </div>
                      {product.description && <p className="mt-3 text-sm text-gray-500">{product.description}</p>}
                      <div className="mt-4 flex items-center justify-between">
                        <Button variant="default" size="sm" onClick={() => addItem(product)}>
                          <Plus size={13} /> Add
                        </Button>
                        {qty > 0 && (
                          <div className="flex items-center gap-2 rounded-full border border-gray-200 bg-white px-2 py-1">
                            <button onClick={() => updateQuantity(product.id, qty - 1)} className="rounded-full p-1 text-gray-500 hover:bg-gray-100">
                              <Minus size={13} />
                            </button>
                            <span className="min-w-5 text-center text-sm font-medium text-gray-800">{qty}</span>
                            <button onClick={() => updateQuantity(product.id, qty + 1)} className="rounded-full p-1 text-gray-500 hover:bg-gray-100">
                              <Plus size={13} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <aside className="w-full border-t border-gray-100 bg-white p-5 lg:w-[380px] lg:border-l lg:border-t-0">
          <h2 className="text-lg font-semibold text-gray-900">Your order</h2>
          <p className="mt-1 text-sm text-gray-500">Review your items before sending them to the kitchen.</p>

          {items.length === 0 ? (
            <div className="mt-8">
              <Empty icon={ShoppingBag} title="Cart is empty" description="Add menu items to start your order." />
            </div>
          ) : (
            <>
              <div className="mt-6 space-y-3">
                {items.map((item) => (
                  <div key={item.id} className="rounded-2xl border border-gray-100 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-gray-900">{item.name}</p>
                        <p className="mt-1 text-xs text-gray-400">{formatCurrency(item.price)} each</p>
                      </div>
                      <span className="text-sm font-semibold text-gray-900">{formatCurrency(item.price * item.quantity)}</span>
                    </div>
                    <div className="mt-3 flex items-center justify-end gap-2">
                      <button onClick={() => updateQuantity(item.id, item.quantity - 1)} className="rounded-full border border-gray-200 p-1.5 text-gray-500 hover:bg-gray-50">
                        <Minus size={13} />
                      </button>
                      <span className="min-w-8 text-center text-sm font-medium">{item.quantity}</span>
                      <button onClick={() => updateQuantity(item.id, item.quantity + 1)} className="rounded-full border border-gray-200 p-1.5 text-gray-500 hover:bg-gray-50">
                        <Plus size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5">
                <div className="mb-4 rounded-2xl border border-gray-100 bg-gray-50 p-4">
                  <p className="text-sm font-semibold text-gray-800">Customer details</p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <Input
                      label="Name"
                      value={customerForm.customer_name}
                      onChange={(event) => setCustomerForm((current) => ({ ...current, customer_name: event.target.value }))}
                      placeholder="Enter your name"
                      required
                    />
                    <Input
                      label="Phone"
                      value={customerForm.customer_phone}
                      onChange={(event) => setCustomerForm((current) => ({ ...current, customer_phone: event.target.value }))}
                      placeholder="Enter phone number"
                    />
                    <div className="sm:col-span-2">
                      <Input
                        label="Email"
                        type="email"
                        value={customerForm.customer_email}
                        onChange={(event) => setCustomerForm((current) => ({ ...current, customer_email: event.target.value }))}
                        placeholder="Enter email address"
                      />
                    </div>
                  </div>
                </div>
                <Textarea label="Notes for kitchen" rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Extra spicy, no onions, etc." />
              </div>

              <div className="mt-6 rounded-2xl bg-gray-50 p-4">
                <div className="flex items-center justify-between text-sm text-gray-500">
                  <span>Subtotal</span>
                  <span>{formatCurrency(totals.subtotal)}</span>
                </div>
                <div className="mt-2 flex items-center justify-between text-sm text-gray-500">
                  <span>Tax</span>
                  <span>{formatCurrency(totals.tax)}</span>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-gray-200 pt-3 text-base font-semibold text-gray-900">
                  <span>Total</span>
                  <span>{formatCurrency(totals.total)}</span>
                </div>
              </div>

              <Button
                variant="primary"
                size="lg"
                className="mt-6 w-full justify-center"
                loading={isSubmitting}
                disabled={!isCustomerReady}
                onClick={handlePlaceOrder}
              >
                Send order to kitchen
              </Button>
            </>
          )}
        </aside>
      </div>
      {storeSettings?.footer_text && <p className="pb-5 text-center text-xs text-gray-400">{storeSettings.footer_text}</p>}
    </div>
  )
}

function PlacedOrderState({ data, orderState, orderSnapshot, trackedOrder, trackingOrder, onPlaceAnother }) {
  try {
    const currentStatus = trackedOrder?.status || 'sent_to_kitchen'
    const statusInfo = getStatusInfo(currentStatus)
    const currentOrderNumber = trackedOrder?.order_number || orderState?.order_number || 'Pending'
    const currentTableNumber = trackedOrder?.table_number || orderState?.table_number || data?.table?.table_number || 'your table'
    const trackedItems = Array.isArray(trackedOrder?.items) && trackedOrder.items.length > 0
      ? trackedOrder.items
      : Array.isArray(orderSnapshot?.items)
        ? orderSnapshot.items
        : []
    const paymentStatus = trackedOrder?.paid_at || trackedOrder?.payment_method ? 'paid' : 'pending'
    const paymentBadge = paymentStatus === 'paid'
      ? { label: 'Paid', variant: 'success' }
      : { label: 'Payment pending', variant: 'warning' }
    const orderSubtotal = trackedOrder?.amount_paid && paymentStatus === 'paid'
      ? trackedItems.reduce((sum, item) => sum + ((item.unit_price || 0) * (item.quantity || 0)), 0)
      : orderSnapshot?.subtotal ?? trackedItems.reduce((sum, item) => sum + ((item.unit_price || 0) * (item.quantity || 0)), 0)
    const orderTax = trackedItems.reduce((sum, item) => {
      if (orderSnapshot?.items) {
        const source = orderSnapshot.items.find((snapshotItem) => snapshotItem.product_id === item.product_id)
        if (source) return sum + (((item.unit_price || 0) * (item.quantity || 0) * (source.tax_percent || 0)) / 100)
      }
      const source = data?.products?.find((product) => product.id === item.product_id)
      const taxPercent = source?.tax_percent || 0
      return sum + (((item.unit_price || 0) * (item.quantity || 0) * taxPercent) / 100)
    }, 0)
    const snapshotTax = orderSnapshot?.tax ?? orderTax
    const orderTotal = paymentStatus === 'paid' && trackedOrder?.amount_paid ? trackedOrder.amount_paid : orderSubtotal + snapshotTax

    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-orange-50 via-white to-pink-50 p-6">
        <div className="card max-w-2xl p-8">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-50 text-green-600">
                <ShoppingBag size={28} />
              </div>
              <h1 className="text-2xl font-semibold text-gray-900">Order placed</h1>
              <p className="mt-2 text-sm text-gray-500">
                Your order <span className="font-semibold text-gray-800">{currentOrderNumber}</span> has been sent to the kitchen for table {currentTableNumber}.
              </p>
              {trackedOrder && (
                <div className="mt-5 space-y-3 text-sm text-gray-600">
                  {trackedOrder.customer_name && (
                    <p>
                      Customer: <span className="font-medium text-gray-800">{trackedOrder.customer_name}</span>
                    </p>
                  )}
                  {trackedOrder.customer_phone && <p>Phone: {trackedOrder.customer_phone}</p>}
                  {trackedOrder.customer_email && <p>Email: {trackedOrder.customer_email}</p>}
                  <div className="flex items-center gap-2">
                    <span className="text-xs uppercase tracking-[0.2em] text-gray-400">Current status</span>
                    <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs uppercase tracking-[0.2em] text-gray-400">Payment</span>
                    <Badge variant={paymentBadge.variant}>{paymentBadge.label}</Badge>
                  </div>
                  {trackedOrder.created_at && <p>Placed at: {safeFormatDateTime(trackedOrder.created_at)}</p>}
                  {trackedOrder.paid_at && <p>Paid at: {safeFormatDateTime(trackedOrder.paid_at)}</p>}
                  {trackedOrder.payment_method && (
                    <p>
                      Payment method: <span className="font-medium capitalize text-gray-800">{trackedOrder.payment_method}</span>
                    </p>
                  )}
                  {trackedOrder.amount_paid != null && (
                    <p>
                      Amount paid: <span className="font-medium text-gray-800">{formatCurrency(trackedOrder.amount_paid)}</span>
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="min-w-[260px] rounded-2xl border border-gray-100 bg-gray-50 p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-400">Track order</p>
              <div className="mt-4 space-y-3">
                {ORDER_STEPS.map((step) => {
                  const active = isStepActive(step.key, currentStatus)
                  const complete = isStepComplete(step.key, currentStatus)
                  return (
                    <div key={step.key} className="flex items-center gap-3">
                      <div
                        className={cn(
                          'flex h-10 w-10 items-center justify-center rounded-full',
                          complete ? 'bg-green-100 text-green-600' : active ? 'bg-brand-50 text-brand-500' : 'bg-white text-gray-400'
                        )}
                      >
                        <step.icon size={18} />
                      </div>
                      <div>
                        <p className={cn('text-sm font-medium', active || complete ? 'text-gray-900' : 'text-gray-400')}>{step.label}</p>
                        <p className="text-xs text-gray-400">{step.helper}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
              {trackingOrder && <p className="mt-4 text-xs text-gray-400">Refreshing order status...</p>}
            </div>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-gray-400">Order number</p>
              <p className="mt-2 text-base font-semibold text-gray-900">{currentOrderNumber}</p>
            </div>
            <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-gray-400">Table</p>
              <p className="mt-2 text-base font-semibold text-gray-900">{currentTableNumber}</p>
            </div>
            <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-gray-400">Payment status</p>
              <div className="mt-2">
                <Badge variant={paymentBadge.variant}>{paymentBadge.label}</Badge>
              </div>
            </div>
          </div>

          {trackedItems.length > 0 && (
            <div className="mt-8 rounded-2xl border border-gray-100">
              <div className="border-b border-gray-100 px-5 py-3 text-sm font-medium text-gray-800">Order items</div>
              <div className="divide-y divide-gray-50">
                {trackedItems.map((item, index) => (
                  <div key={item.id || `${item.product_name || 'item'}-${index}`} className="flex items-center justify-between px-5 py-4 text-sm">
                    <div>
                      <p className="font-medium text-gray-800">{item.product_name || `Item ${index + 1}`}</p>
                      {item.variant_info && <p className="text-xs text-gray-400">{item.variant_info}</p>}
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-gray-400">x{item.quantity || 0}</p>
                      <p className="font-medium text-gray-900">{formatCurrency((item.unit_price || 0) * (item.quantity || 0))}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="rounded-2xl border border-gray-100 bg-white p-5">
              <p className="text-sm font-semibold text-gray-900">Order details</p>
              <div className="mt-4 space-y-3 text-sm text-gray-600">
                <div className="flex items-start justify-between gap-4">
                  <span className="text-gray-400">Customer</span>
                  <span className="text-right font-medium text-gray-800">{trackedOrder?.customer_name || orderSnapshot?.customer_name || 'Guest customer'}</span>
                </div>
                {(trackedOrder?.customer_phone || orderSnapshot?.customer_phone) && (
                  <div className="flex items-start justify-between gap-4">
                    <span className="text-gray-400">Phone</span>
                    <span className="text-right font-medium text-gray-800">{trackedOrder?.customer_phone || orderSnapshot?.customer_phone}</span>
                  </div>
                )}
                {(trackedOrder?.customer_email || orderSnapshot?.customer_email) && (
                  <div className="flex items-start justify-between gap-4">
                    <span className="text-gray-400">Email</span>
                    <span className="text-right font-medium text-gray-800">{trackedOrder?.customer_email || orderSnapshot?.customer_email}</span>
                  </div>
                )}
                <div className="flex items-start justify-between gap-4">
                  <span className="text-gray-400">Kitchen status</span>
                  <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <span className="text-gray-400">Payment method</span>
                  <span className="text-right font-medium capitalize text-gray-800">{trackedOrder?.payment_method || 'Not paid yet'}</span>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <span className="text-gray-400">Notes</span>
                  <span className="text-right font-medium text-gray-800">{trackedOrder?.notes || orderSnapshot?.notes || 'No notes added'}</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-gray-100 bg-gray-50 p-5">
              <p className="text-sm font-semibold text-gray-900">Payment summary</p>
              <div className="mt-4 space-y-3 text-sm text-gray-600">
                <div className="flex items-center justify-between">
                  <span>Subtotal</span>
                  <span className="font-medium text-gray-800">{formatCurrency(orderSubtotal)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Tax</span>
                  <span className="font-medium text-gray-800">{formatCurrency(snapshotTax)}</span>
                </div>
                <div className="flex items-center justify-between border-t border-gray-200 pt-3 text-base font-semibold text-gray-900">
                  <span>Total</span>
                  <span>{formatCurrency(orderTotal)}</span>
                </div>
                <div className="rounded-2xl bg-white px-4 py-3 text-xs text-gray-500">
                  {paymentStatus === 'paid'
                    ? 'Payment has been completed for this order.'
                    : 'Payment is still pending and will update here once completed.'}
                </div>
              </div>
            </div>
          </div>

          <Button variant="primary" className="mt-6" onClick={onPlaceAnother}>
            Place another order
          </Button>
        </div>
      </div>
    )
  } catch {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-orange-50 via-white to-pink-50 p-6">
        <div className="card max-w-xl p-8">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-50 text-green-600">
            <ShoppingBag size={28} />
          </div>
          <h1 className="text-2xl font-semibold text-gray-900">Order placed</h1>
          <p className="mt-2 text-sm text-gray-500">Your order has been sent to the kitchen successfully.</p>
          <Button variant="primary" className="mt-6" onClick={onPlaceAnother}>
            Place another order
          </Button>
        </div>
      </div>
    )
  }
}

const ORDER_STEPS = [
  { key: 'sent_to_kitchen', label: 'Sent to kitchen', helper: 'Your order has reached the kitchen queue.', icon: Clock3 },
  { key: 'preparing', label: 'Preparing', helper: 'The kitchen is currently making your order.', icon: CookingPot },
  { key: 'completed', label: 'Ready to serve', helper: 'Your order is ready from the kitchen side.', icon: CheckCircle2 },
  { key: 'paid', label: 'Paid', helper: 'Payment has been completed.', icon: Wallet },
]

function getStatusInfo(status) {
  const map = {
    open: { label: 'Open', variant: 'info' },
    sent_to_kitchen: { label: 'Sent to kitchen', variant: 'warning' },
    preparing: { label: 'Preparing', variant: 'brand' },
    completed: { label: 'Ready', variant: 'success' },
    paid: { label: 'Paid', variant: 'success' },
    cancelled: { label: 'Cancelled', variant: 'danger' },
  }
  return map[status] || { label: status || 'Pending', variant: 'default' }
}

function isStepActive(step, status) {
  return step === status || (step === 'completed' && status === 'paid')
}

function isStepComplete(step, status) {
  const order = ['sent_to_kitchen', 'preparing', 'completed', 'paid']
  return order.indexOf(status) >= order.indexOf(step)
}

function safeFormatDateTime(value) {
  try {
    return formatDateTime(value)
  } catch {
    return 'Not available'
  }
}

function resetDraftState(setItems, setNotes, setCustomerForm, setOrderState) {
  setItems([])
  setNotes('')
  setCustomerForm({
    customer_name: '',
    customer_phone: '',
    customer_email: '',
  })
  setOrderState(null)
}
