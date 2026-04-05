import { create } from 'zustand'

export const useCartStore = create((set, get) => ({
  items:     [],
  tableId:   null,
  sessionId: null,
  notes:     '',
  orderId:   null,

  setTable:   (tableId)   => set({ tableId }),
  setSession: (sessionId) => set({ sessionId }),
  setOrderId: (orderId)   => set({ orderId }),
  setNotes:   (notes)     => set({ notes }),

  addItem: (product, variantInfo = null) => {
    const items = get().items
    const key = `${product.id}-${variantInfo || ''}`
    const existing = items.find((i) => i.key === key)
    if (existing) {
      set({ items: items.map((i) => i.key === key ? { ...i, quantity: i.quantity + 1 } : i) })
    } else {
      set({ items: [...items, { key, product_id: product.id, name: product.name, price: product.price, quantity: 1, variantInfo, emoji: product.emoji || '🍽️' }] })
    }
  },

  removeItem: (key) => set({ items: get().items.filter((i) => i.key !== key) }),

  updateQty: (key, qty) => {
    if (qty <= 0) return get().removeItem(key)
    set({ items: get().items.map((i) => i.key === key ? { ...i, quantity: qty } : i) })
  },

  clearCart: () => set({ items: [], tableId: null, orderId: null, notes: '' }),

  get subtotal() {
    return get().items.reduce((s, i) => s + i.price * i.quantity, 0)
  },
  get tax() {
    return get().items.reduce((s, i) => s + (i.price * i.quantity * 0.05), 0)
  },
  get total() {
    return get().subtotal + get().tax
  },
  get itemCount() {
    return get().items.reduce((s, i) => s + i.quantity, 0)
  },

  toOrderPayload: () => {
    const s = get()
    return {
      table_id:   s.tableId,
      session_id: s.sessionId,
      notes:      s.notes,
      items: s.items.map((i) => ({
        product_id:   i.product_id,
        quantity:     i.quantity,
        variant_info: i.variantInfo,
      })),
    }
  },
}))
