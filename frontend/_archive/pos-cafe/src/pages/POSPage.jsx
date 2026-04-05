import { useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { floorsApi, productsApi, ordersApi } from '@/api'
import { useCartStore } from '@/store/cartStore'
import { useSessionStore } from '@/store/sessionStore'
import { TableCard, FloorTabs } from '@/components/pos/FloorPlan'
import { ProductGrid } from '@/components/pos/ProductGrid'
import { CartPanel } from '@/components/pos/CartPanel'
import { PaymentModal } from '@/components/pos/PaymentModal'
import { Spinner, Empty } from '@/components/ui'
import { ChevronLeft, Layers } from 'lucide-react'
import { cn } from '@/utils'

export default function POSPage() {
  const qc = useQueryClient()
  const { session } = useSessionStore()
  const { items, addItem, clearCart, setTable, setSession, setOrderId, orderId, tableId, toOrderPayload } = useCartStore()

  const [activeFloorId, setActiveFloorId] = useState(null)
  const [selectedTable, setSelectedTable] = useState(null)
  const [view, setView] = useState('floor') // 'floor' | 'products'
  const [payOpen, setPayOpen] = useState(false)

  // Data
  const { data: floors = [], isLoading: floorsLoading } = useQuery({
    queryKey: ['floors'],
    queryFn: floorsApi.list,
    onSuccess: (data) => { if (data.length && !activeFloorId) setActiveFloorId(data[0].id) },
  })

  const { data: products = [] } = useQuery({ queryKey: ['products'], queryFn: productsApi.list })
  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: productsApi.listCategories })

  const activeFloor = floors.find((f) => f.id === activeFloorId) || floors[0]

  // Create/update order
  const createOrder = useMutation({
    mutationFn: ordersApi.create,
    onSuccess: (order) => { setOrderId(order.id); return order },
    onError: (e) => toast.error(e || 'Failed to create order'),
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
      toast.success('Order sent to kitchen!')
      qc.invalidateQueries(['orders'])
    },
    onError: (e) => toast.error(e || 'Failed to send to kitchen'),
  })

  const handleCheckout = async () => {
    if (!session) return toast.error('Open a POS session first')
    if (!items.length) return toast.error('Cart is empty')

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
    setSelectedTable(table)
    setTable(table.id)
    if (session) setSession(session.id)
    setView('products')
  }

  const handleBackToFloor = () => {
    setView('floor')
    setSelectedTable(null)
    setTable(null)
    clearCart()
  }

  const handlePaymentSuccess = () => {
    qc.invalidateQueries(['floors'])
    setView('floor')
    setSelectedTable(null)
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
          onSendToKitchen={() => sendToKitchen.mutate()}
          onCheckout={handleCheckout}
          sending={sendToKitchen.isPending}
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
    </div>
  )
}
