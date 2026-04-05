import { useEffect, useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { customersApi, floorsApi, productsApi, ordersApi } from '@/api'
import { useCartStore } from '@/store/cartStore'
import { useSessionStore } from '@/store/sessionStore'
import { TableCard, FloorTabs } from '@/components/pos/FloorPlan'
import { ProductGrid } from '@/components/pos/ProductGrid'
import { CartPanel } from '@/components/pos/CartPanel'
import { PaymentModal } from '@/components/pos/PaymentModal'
import { Spinner, Empty, Modal, Button, Input, Textarea } from '@/components/ui'
import { ChevronLeft, Layers } from 'lucide-react'
import { cn } from '@/utils'
import { clearCustomerDisplay, publishCustomerOrder } from '@/utils/customerDisplay'

export default function POSPage() {
  const qc = useQueryClient()
  const { session } = useSessionStore()
  const {
    items,
    addItem,
    clearCart,
    setTable,
    setSession,
    setCustomer,
    setOrderId,
    orderId,
    tableId,
    customerId,
    toOrderPayload,
    hydrateOrder,
  } = useCartStore()

  const [activeFloorId, setActiveFloorId] = useState(null)
  const [selectedTable, setSelectedTable] = useState(null)
  const [view, setView] = useState('floor') // 'floor' | 'products'
  const [payOpen, setPayOpen] = useState(false)
  const [kitchenWarningOpen, setKitchenWarningOpen] = useState(false)
  const [customerModalOpen, setCustomerModalOpen] = useState(false)
  const [customerForm, setCustomerForm] = useState({ name: '', phone: '', email: '', notes: '' })
  const [sentCartSnapshot, setSentCartSnapshot] = useState('')
  const [activeTableOrderStatus, setActiveTableOrderStatus] = useState(null)

  const cartSnapshot = JSON.stringify({
    items: items.map((item) => ({
      product_id: item.product_id,
      quantity: item.quantity,
      variantInfo: item.variantInfo || null,
    })),
    notes: useCartStore.getState().notes || '',
  })

  const orderSentToKitchen = Boolean(sentCartSnapshot) && sentCartSnapshot === cartSnapshot

  // Data
  const { data: floors = [], isLoading: floorsLoading } = useQuery({
    queryKey: ['floors'],
    queryFn: floorsApi.list,
    onSuccess: (data) => { if (data.length && !activeFloorId) setActiveFloorId(data[0].id) },
  })

  const { data: products = [] } = useQuery({ queryKey: ['products'], queryFn: productsApi.list })
  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: productsApi.listCategories })
  const { data: customers = [] } = useQuery({ queryKey: ['customers'], queryFn: customersApi.list })
  const { data: sessionOrders = [] } = useQuery({
    queryKey: ['orders', 'pos-session', session?.id],
    queryFn: () => ordersApi.list({ session_id: session.id }),
    enabled: Boolean(session?.id),
    refetchInterval: 5000,
  })

  const activeFloor = floors.find((f) => f.id === activeFloorId) || floors[0]

  useEffect(() => {
    if (!items.length) {
      clearCustomerDisplay()
      return
    }

    publishCustomerOrder({
      order_number: orderId ? `Order #${orderId}` : selectedTable?.table_number ? `Table ${selectedTable.table_number}` : 'Current order',
      table_id: selectedTable?.id || tableId,
      items,
      notes: useCartStore.getState().notes,
    })
  }, [items, orderId, selectedTable, tableId])

  // Create/update order
  const createOrder = useMutation({
    mutationFn: ordersApi.create,
    onSuccess: (order) => { setOrderId(order.id); return order },
    onError: (e) => toast.error(e || 'Failed to create order'),
  })

  const createCustomer = useMutation({
    mutationFn: customersApi.create,
    onSuccess: (customer) => {
      toast.success('Customer added')
      qc.invalidateQueries(['customers'])
      setCustomer(customer)
      setCustomerModalOpen(false)
      setCustomerForm({ name: '', phone: '', email: '', notes: '' })
    },
    onError: (error) => toast.error(error || 'Failed to add customer'),
  })

  const sendToKitchen = useMutation({
    mutationFn: async () => {
      let id = orderId
      if (!id) {
        const order = await createOrder.mutateAsync(toOrderPayload())
        id = order.id
      }
      return ordersApi.sendToKitchen(id)
    },
    onSuccess: () => {
      setSentCartSnapshot(cartSnapshot)
      setKitchenWarningOpen(false)
      toast.success('Order sent to kitchen!')
      qc.invalidateQueries(['orders'])
    },
    onError: (e) => toast.error(e || 'Failed to send to kitchen'),
  })

  const handleCheckout = async () => {
    if (!session) return toast.error('Open a POS session first')
    if (!items.length) return toast.error('Cart is empty')

    if (!orderSentToKitchen) {
      setKitchenWarningOpen(true)
      return
    }

    if (!orderId) {
      try {
        const payload = { ...toOrderPayload(), session_id: session.id }
        const order = await createOrder.mutateAsync(payload)
        setOrderId(order.id)
      } catch { return }
    }
    setPayOpen(true)
  }

  const handleTableSelect = (table) => {
    const activeOrder = sessionOrders.find(
      (order) =>
        order.table_id === table.id &&
        order.status !== 'paid' &&
        order.status !== 'cancelled'
    )

    setSelectedTable(table)
    setTable(table.id)
    if (session) setSession(session.id)

    if (activeOrder) {
      hydrateOrder({
        orderId: activeOrder.id,
        tableId: table.id,
        sessionId: session?.id || activeOrder.session_id || null,
        customerId: activeOrder.customer_id || null,
        customerDetails: activeOrder.customer_id
          ? {
              id: activeOrder.customer_id,
              name: activeOrder.customer_name,
              phone: activeOrder.customer_phone,
              email: activeOrder.customer_email,
            }
          : null,
        notes: activeOrder.notes || '',
        items: (activeOrder.items || []).map((item) => ({
          key: `${item.product_id}-${item.variant_info || ''}`,
          product_id: item.product_id,
          name: item.product_name,
          price: item.unit_price,
          quantity: item.quantity,
          variantInfo: item.variant_info || null,
          emoji: '🍽️',
          image_url: products.find((product) => product.id === item.product_id)?.image_url || null,
        })),
      })

      setSentCartSnapshot(
        activeOrder.status === 'sent_to_kitchen'
          ? JSON.stringify({
              items: (activeOrder.items || []).map((item) => ({
                product_id: item.product_id,
                quantity: item.quantity,
                variantInfo: item.variant_info || null,
              })),
              notes: activeOrder.notes || '',
            })
          : ''
      )
      setActiveTableOrderStatus(activeOrder.status)
    } else {
      setOrderId(null)
      setCustomer(null)
      setSentCartSnapshot('')
      setActiveTableOrderStatus(null)
    }

    setView('products')
  }

  const handleBackToFloor = () => {
    setView('floor')
    setSelectedTable(null)
    setTable(null)
    setSentCartSnapshot('')
    setActiveTableOrderStatus(null)
    setKitchenWarningOpen(false)
    clearCart()
    clearCustomerDisplay()
  }

  const handlePaymentSuccess = () => {
    qc.invalidateQueries(['floors'])
    setView('floor')
    setSelectedTable(null)
    setSentCartSnapshot('')
    setActiveTableOrderStatus(null)
    setKitchenWarningOpen(false)
  }

  if (!session) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Empty
          icon={Layers}
          title="No active session"
          description="Open a POS session from the sidebar to start taking orders."
        />
      </div>
    )
  }

  return (
    <div className="flex flex-1 overflow-hidden">
      {/* Left: floor/products */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Topbar */}
        <div className="flex items-center gap-3 border-b border-gray-100 bg-white px-4 py-3">
          {view === 'products' ? (
            <>
              <button
                onClick={handleBackToFloor}
                className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-800 transition-colors"
              >
                <ChevronLeft size={15} /> Floor view
              </button>
              <span className="text-gray-300">|</span>
              <span className="text-sm font-medium text-gray-700">
                {selectedTable?.table_number} — New order
              </span>
            </>
          ) : (
            <>
              <span className="text-sm font-semibold text-gray-800">Floor Plan</span>
              <div className="ml-2">
                {floorsLoading ? (
                  <Spinner size={14} />
                ) : (
                  <FloorTabs floors={floors} activeFloor={activeFloorId || activeFloor?.id} onChange={setActiveFloorId} />
                )}
              </div>
            </>
          )}
        </div>

        {/* Content */}
        {view === 'floor' ? (
          <div className="flex-1 overflow-y-auto p-5">
            {floorsLoading ? (
              <div className="flex h-full items-center justify-center"><Spinner /></div>
            ) : !activeFloor?.tables?.length ? (
              <Empty icon={Layers} title="No tables" description="Add tables in Floors & Tables settings." />
            ) : (
              <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                {activeFloor.tables.filter((t) => t.is_active).map((table) => (
                  <TableCard
                    key={table.id}
                    table={table}
                    selected={selectedTable?.id === table.id}
                    onClick={() => handleTableSelect(table)}
                  />
                ))}
              </div>
            )}
          </div>
        ) : (
          <ProductGrid
            products={products}
            categories={categories}
            onAdd={(product) => {
              if (activeTableOrderStatus === 'sent_to_kitchen') {
                toast.error('This table already has an unpaid kitchen order. Complete payment first.')
                return
              }
              addItem(product)
              toast.success(`${product.name} added`, { duration: 1200 })
            }}
          />
        )}
      </div>

      {/* Right: cart */}
      <div className="w-72 xl:w-80 flex-shrink-0">
        <CartPanel
          table={selectedTable}
          customers={customers}
          selectedCustomerId={customerId || ''}
          onSelectCustomer={(nextCustomerId) => {
            const selectedCustomer = customers.find((customer) => String(customer.id) === String(nextCustomerId))
            setCustomer(selectedCustomer || null)
          }}
          onOpenAddCustomer={() => setCustomerModalOpen(true)}
          onSendToKitchen={() => sendToKitchen.mutate()}
          onCheckout={handleCheckout}
          sending={sendToKitchen.isPending}
          canSendToKitchen={activeTableOrderStatus !== 'sent_to_kitchen'}
          checkoutLabel={activeTableOrderStatus === 'sent_to_kitchen' ? 'Pay' : 'Checkout'}
        />
      </div>

      {/* Payment modal */}
      <PaymentModal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        orderId={orderId}
        total={items.reduce((s, i) => s + i.price * i.quantity, 0) * 1.05}
        onSuccess={handlePaymentSuccess}
      />

      <Modal open={kitchenWarningOpen} onClose={() => setKitchenWarningOpen(false)} title="Warning !">
        <div className="space-y-6">
          <p className="text-base leading-7 text-gray-700">
            It seems that the order has not been sent. Would you like to send it to preparation?
          </p>
          <div className="flex gap-3">
            <Button
              variant="primary"
              onClick={() => sendToKitchen.mutate()}
              loading={sendToKitchen.isPending}
            >
              Order
            </Button>
            <Button variant="default" onClick={() => setKitchenWarningOpen(false)}>
              Discard
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={customerModalOpen} onClose={() => setCustomerModalOpen(false)} title="Add customer">
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            createCustomer.mutate({
              name: customerForm.name,
              phone: customerForm.phone || null,
              email: customerForm.email || null,
              notes: customerForm.notes || null,
            })
          }}
        >
          <Input label="Name" value={customerForm.name} onChange={(event) => setCustomerForm((current) => ({ ...current, name: event.target.value }))} required />
          <Input label="Phone" value={customerForm.phone} onChange={(event) => setCustomerForm((current) => ({ ...current, phone: event.target.value }))} />
          <Input label="Email" type="email" value={customerForm.email} onChange={(event) => setCustomerForm((current) => ({ ...current, email: event.target.value }))} />
          <Textarea label="Notes" rows={3} value={customerForm.notes} onChange={(event) => setCustomerForm((current) => ({ ...current, notes: event.target.value }))} />
          <div className="flex justify-end gap-3">
            <Button variant="default" type="button" onClick={() => setCustomerModalOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={createCustomer.isPending}>Save customer</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
