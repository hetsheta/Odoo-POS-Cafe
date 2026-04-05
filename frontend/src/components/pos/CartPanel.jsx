import { Minus, Plus, Trash2, ChefHat, CreditCard, StickyNote } from 'lucide-react'

import { useCartStore } from '@/store/cartStore'
import { formatCurrency } from '@/utils'
import { Button, Select, Textarea } from '@/components/ui'

export function CartPanel({
  onSendToKitchen,
  onCheckout,
  sending,
  table,
  customers = [],
  selectedCustomerId = '',
  onSelectCustomer,
  onOpenAddCustomer,
  canSendToKitchen = true,
  checkoutLabel = 'Checkout',
}) {
  const { items, updateQty, removeItem, notes, setNotes, customerDetails } = useCartStore()
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const tax = subtotal * 0.05
  const total = subtotal + tax

  return (
    <div className="flex h-full flex-col border-l border-gray-100 bg-white">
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

      <div className="flex-1 overflow-y-auto">
        {items.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gray-100 text-2xl">Cart</div>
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

      {items.length > 0 && (
        <div className="border-t border-gray-100 px-4 py-3">
          <div className="mb-4 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-medium text-gray-500">Customer</p>
              <Button variant="ghost" size="xs" type="button" onClick={onOpenAddCustomer}>
                Add new
              </Button>
            </div>
            <Select value={selectedCustomerId} onChange={(event) => onSelectCustomer?.(event.target.value)}>
              <option value="">Walk-in / no customer</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}{customer.phone ? ` · ${customer.phone}` : ''}
                </option>
              ))}
            </Select>
            {customerDetails && (
              <p className="text-[11px] text-gray-400">
                {customerDetails.name}
                {customerDetails.phone ? ` · ${customerDetails.phone}` : ''}
                {customerDetails.email ? ` · ${customerDetails.email}` : ''}
              </p>
            )}
          </div>
          <div className="mb-1.5 flex items-center gap-1.5">
            <StickyNote size={12} className="text-gray-400" />
            <span className="text-xs text-gray-400">Order notes</span>
          </div>
          <Textarea
            placeholder="Special instructions..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            className="text-xs"
          />
        </div>
      )}

      <div className="space-y-3 border-t border-gray-100 px-4 py-4">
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

        {canSendToKitchen && (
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
        )}

        <Button
          variant="primary"
          size="md"
          className="w-full justify-center gap-2"
          onClick={onCheckout}
          disabled={!items.length}
        >
          <CreditCard size={15} />
          {checkoutLabel}
          {items.length > 0 ? ` · ${formatCurrency(total)}` : ''}
        </Button>
      </div>
    </div>
  )
}

function CartItem({ item, onUpdateQty, onRemove }) {
  return (
    <div className="cart-item-enter flex items-center gap-3 py-3">
      <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gray-50 text-xl">
        {item.image_url ? (
          <img src={item.image_url} alt={item.name} className="h-full w-full object-cover" />
        ) : (
          <span>{item.emoji}</span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium text-gray-800">{item.name}</p>
        {item.variantInfo && <p className="text-[10px] text-gray-400">{item.variantInfo}</p>}
        <p className="text-xs font-medium text-brand-400">{formatCurrency(item.price)}</p>
      </div>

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

      <div className="text-right">
        <p className="text-xs font-medium text-gray-700">{formatCurrency(item.price * item.quantity)}</p>
        <button
          onClick={() => onRemove(item.key)}
          className="mt-0.5 text-gray-300 transition-colors hover:text-red-400"
        >
          <Trash2 size={11} />
        </button>
      </div>
    </div>
  )
}
