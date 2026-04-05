import { Minus, Plus, Trash2, ChefHat, CreditCard, StickyNote } from 'lucide-react'
import { useCartStore } from '@/store/cartStore'
import { formatCurrency } from '@/utils'
import { Button, Textarea } from '@/components/ui'

export function CartPanel({ onSendToKitchen, onCheckout, sending, table }) {
  const { items, updateQty, removeItem, notes, setNotes } = useCartStore()
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0)
  const tax = subtotal * 0.05
  const total = subtotal + tax

  return (
    <div className="flex h-full flex-col bg-white border-l border-gray-100">
      {/* Header */}
      <div className="border-b border-gray-100 px-4 py-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-gray-900">Current Order</p>
          {table && (
            <span className="badge bg-brand-50 text-brand-600 text-xs">
              {table.table_number}
            </span>
          )}
        </div>
        {items.length > 0 && (
          <p className="mt-0.5 text-xs text-gray-400">{items.length} line{items.length > 1 ? 's' : ''}</p>
        )}
      </div>

      {/* Items */}
      <div className="flex-1 overflow-y-auto">
        {items.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gray-100 text-2xl">🛒</div>
            <div>
              <p className="text-sm font-medium text-gray-600">Cart is empty</p>
              <p className="mt-0.5 text-xs text-gray-400">Select a table and add products</p>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-gray-50 px-4">
            {items.map((item) => (
              <CartItem key={item.key} item={item} onUpdateQty={updateQty} onRemove={removeItem} />
            ))}
          </div>
        )}
      </div>

      {/* Notes */}
      {items.length > 0 && (
        <div className="border-t border-gray-100 px-4 py-3">
          <div className="flex items-center gap-1.5 mb-1.5">
            <StickyNote size={12} className="text-gray-400" />
            <span className="text-xs text-gray-400">Order notes</span>
          </div>
          <Textarea
            placeholder="Special instructions…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            className="text-xs"
          />
        </div>
      )}

      {/* Totals + actions */}
      <div className="border-t border-gray-100 px-4 py-4 space-y-3">
        {items.length > 0 && (
          <div className="space-y-1.5 rounded-xl bg-gray-50 p-3">
            <div className="flex justify-between text-xs text-gray-500">
              <span>Subtotal</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between text-xs text-gray-500">
              <span>GST (5%)</span>
              <span>{formatCurrency(tax)}</span>
            </div>
            <div className="flex justify-between border-t border-gray-200 pt-1.5 text-sm font-semibold text-gray-900">
              <span>Total</span>
              <span className="text-brand-400">{formatCurrency(total)}</span>
            </div>
          </div>
        )}

        <Button
          variant="default"
          size="md"
          className="w-full justify-center gap-2"
          onClick={onSendToKitchen}
          loading={sending}
          disabled={!items.length}
        >
          <ChefHat size={15} />
          Send to Kitchen
        </Button>

        <Button
          variant="primary"
          size="md"
          className="w-full justify-center gap-2"
          onClick={onCheckout}
          disabled={!items.length}
        >
          <CreditCard size={15} />
          Checkout · {items.length > 0 ? formatCurrency(total) : ''}
        </Button>
      </div>
    </div>
  )
}

function CartItem({ item, onUpdateQty, onRemove }) {
  return (
    <div className="cart-item-enter flex items-center gap-3 py-3">
      <span className="text-xl">{item.emoji}</span>
      <div className="flex-1 min-w-0">
        <p className="truncate text-xs font-medium text-gray-800">{item.name}</p>
        {item.variantInfo && (
          <p className="text-[10px] text-gray-400">{item.variantInfo}</p>
        )}
        <p className="text-xs text-brand-400 font-medium">₹{item.price}</p>
      </div>

      {/* Qty controls */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => onUpdateQty(item.key, item.quantity - 1)}
          className="flex h-6 w-6 items-center justify-center rounded-full border border-gray-200 text-gray-500 transition-all hover:border-red-300 hover:bg-red-50 hover:text-red-500"
        >
          <Minus size={10} strokeWidth={2.5} />
        </button>
        <span className="w-6 text-center text-xs font-semibold text-gray-800">{item.quantity}</span>
        <button
          onClick={() => onUpdateQty(item.key, item.quantity + 1)}
          className="flex h-6 w-6 items-center justify-center rounded-full border border-gray-200 text-gray-500 transition-all hover:border-brand-300 hover:bg-brand-50 hover:text-brand-500"
        >
          <Plus size={10} strokeWidth={2.5} />
        </button>
      </div>

      {/* Line total + remove */}
      <div className="text-right">
        <p className="text-xs font-medium text-gray-700">₹{(item.price * item.quantity).toFixed(0)}</p>
        <button
          onClick={() => onRemove(item.key)}
          className="mt-0.5 text-gray-300 hover:text-red-400 transition-colors"
        >
          <Trash2 size={11} />
        </button>
      </div>
    </div>
  )
}
