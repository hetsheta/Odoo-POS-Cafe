import { create } from 'zustand'

export const useCartStore = create((set, get) => ({
  items: [],
  tableId: null,
  sessionId: null,
  customerId: null,
  customerDetails: null,
  notes: '',
  orderId: null,

  setTable: (tableId) => set({ tableId }),
  setSession: (sessionId) => set({ sessionId }),
  setCustomer: (customer) => set({
    customerId: customer?.id || null,
    customerDetails: customer || null,
  }),
  setOrderId: (orderId) => set({ orderId }),
  setNotes: (notes) => set({ notes }),
  hydrateOrder: ({ orderId, tableId, sessionId, customerId, customerDetails, notes, items }) =>
    set({
      orderId,
      tableId,
      sessionId,
      customerId: customerId || null,
      customerDetails: customerDetails || null,
      notes: notes || '',
      items,
    }),

  addItem: (product, variantInfo = null) => {
    const items = get().items
    const key = `${product.id}-${variantInfo || ''}`
    const existing = items.find((item) => item.key === key)

    if (existing) {
      set({ items: items.map((item) => item.key === key ? { ...item, quantity: item.quantity + 1 } : item) })
      return
    }

    set({
      items: [
        ...items,
        {
          key,
          product_id: product.id,
          name: product.name,
          price: product.price,
          quantity: 1,
          variantInfo,
          emoji: product.emoji || '🍽️',
          image_url: product.image_url || null,
        },
      ],
    })
  },

  removeItem: (key) => set({ items: get().items.filter((item) => item.key !== key) }),

  updateQty: (key, qty) => {
    if (qty <= 0) return get().removeItem(key)
    set({ items: get().items.map((item) => item.key === key ? { ...item, quantity: qty } : item) })
  },

  clearCart: () => set({ items: [], tableId: null, sessionId: null, customerId: null, customerDetails: null, orderId: null, notes: '' }),

  get subtotal() {
    return get().items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  },
  get tax() {
    return get().items.reduce((sum, item) => sum + item.price * item.quantity * 0.05, 0)
  },
  get total() {
    return get().subtotal + get().tax
  },
  get itemCount() {
    return get().items.reduce((sum, item) => sum + item.quantity, 0)
  },

  toOrderPayload: () => {
    const state = get()
    return {
      table_id: state.tableId,
      session_id: state.sessionId,
      customer_id: state.customerId,
      notes: state.notes,
      items: state.items.map((item) => ({
        product_id: item.product_id,
        quantity: item.quantity,
        variant_info: item.variantInfo,
      })),
    }
  },
}))
