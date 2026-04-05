import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Receipt, Trash2, Users } from 'lucide-react'
import toast from 'react-hot-toast'

import { customersApi } from '@/api'
import { Badge, Button, Empty, Input, Modal, PageHeader, Spinner, Textarea } from '@/components/ui'
import { formatCurrency, formatDateTime } from '@/utils'

const EMPTY_FORM = { name: '', email: '', phone: '', notes: '' }

export default function CustomersPage() {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [ordersOpen, setOrdersOpen] = useState(false)
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)

  const { data: customers = [], isLoading } = useQuery({
    queryKey: ['customers'],
    queryFn: customersApi.list,
  })
  const { data: customerOrders = [], isLoading: ordersLoading } = useQuery({
    queryKey: ['customer-orders', selectedCustomer?.id],
    queryFn: () => customersApi.orders(selectedCustomer.id),
    enabled: Boolean(selectedCustomer?.id && ordersOpen),
  })

  const save = useMutation({
    mutationFn: (payload) => (editing ? customersApi.update(editing.id, payload) : customersApi.create(payload)),
    onSuccess: () => {
      toast.success(editing ? 'Customer updated' : 'Customer created')
      qc.invalidateQueries(['customers'])
      setOpen(false)
      setEditing(null)
      setForm(EMPTY_FORM)
    },
    onError: (error) => toast.error(error || 'Failed to save customer'),
  })

  const remove = useMutation({
    mutationFn: customersApi.remove,
    onSuccess: () => {
      toast.success('Customer removed')
      qc.invalidateQueries(['customers'])
    },
    onError: (error) => toast.error(error || 'Failed to remove customer'),
  })

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setOpen(true)
  }

  const openEdit = (customer) => {
    setEditing(customer)
    setForm({
      name: customer.name || '',
      email: customer.email || '',
      phone: customer.phone || '',
      notes: customer.notes || '',
    })
    setOpen(true)
  }

  const openOrders = (customer) => {
    setSelectedCustomer(customer)
    setOrdersOpen(true)
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <PageHeader
        title="Customers"
        subtitle="Create and manage your customer records"
        actions={<Button variant="primary" size="sm" onClick={openCreate}><Plus size={14} /> Add customer</Button>}
      />

      <div className="flex-1 overflow-y-auto p-6">
        {isLoading ? (
          <div className="flex h-full items-center justify-center"><Spinner size={24} /></div>
        ) : customers.length === 0 ? (
          <Empty icon={Users} title="No customers yet" description="Add your first customer record." action={<Button variant="primary" size="sm" onClick={openCreate}><Plus size={14} /> Add customer</Button>} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {customers.map((customer) => (
              <div key={customer.id} className="card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-base font-semibold text-gray-900">{customer.name}</p>
                    <p className="mt-1 text-sm text-gray-500">{customer.email || 'No email'}</p>
                    <p className="text-sm text-gray-500">{customer.phone || 'No phone'}</p>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => openEdit(customer)} className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
                      <Pencil size={14} />
                    </button>
                    <button onClick={() => openOrders(customer)} className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700" title="View linked orders">
                      <Receipt size={14} />
                    </button>
                    <button onClick={() => { if (confirm('Remove this customer?')) remove.mutate(customer.id) }} className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-500">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                {customer.notes && <p className="mt-4 rounded-xl bg-gray-50 px-3 py-2 text-sm text-gray-600">{customer.notes}</p>}
                <p className="mt-4 text-xs text-gray-400">Created {formatDateTime(customer.created_at)}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit customer' : 'Add customer'}>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            save.mutate({
              ...form,
              email: form.email || null,
              phone: form.phone || null,
              notes: form.notes || null,
            })
          }}
        >
          <Input label="Name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
          <Input label="Email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
          <Input label="Phone" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
          <Textarea label="Notes" rows={3} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
          <div className="flex justify-end gap-3">
            <Button variant="default" type="button" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={save.isPending}>{editing ? 'Save changes' : 'Create customer'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={ordersOpen} onClose={() => setOrdersOpen(false)} title={selectedCustomer ? `${selectedCustomer.name} orders` : 'Customer orders'} size="lg">
        {ordersLoading ? (
          <div className="flex h-40 items-center justify-center"><Spinner size={24} /></div>
        ) : customerOrders.length === 0 ? (
          <Empty
            icon={Receipt}
            title="No linked orders"
            description="This customer does not have any linked orders yet."
          />
        ) : (
          <div className="space-y-3">
            <div className="rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-600">
              Total orders: <span className="font-semibold text-gray-900">{customerOrders.length}</span>
              <span className="mx-2 text-gray-300">|</span>
              Total spend:{' '}
              <span className="font-semibold text-gray-900">
                {formatCurrency(customerOrders.reduce((sum, order) => sum + (order.payment?.amount || 0), 0))}
              </span>
            </div>

            <div className="space-y-3">
              {customerOrders.map((order) => (
                <div key={order.id} className="rounded-xl border border-gray-100 p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{order.order_number}</p>
                      <p className="mt-1 text-xs text-gray-500">
                        {order.table_id ? `Table ${order.table_id}` : 'Takeaway'} · {formatDateTime(order.created_at)}
                      </p>
                      {(order.customer_name || order.customer_phone || order.customer_email) && (
                        <div className="mt-2 space-y-1 text-xs text-gray-500">
                          {order.customer_name && <p>Customer: {order.customer_name}</p>}
                          {order.customer_phone && <p>Phone: {order.customer_phone}</p>}
                          {order.customer_email && <p>Email: {order.customer_email}</p>}
                        </div>
                      )}
                    </div>
                    <Badge variant={order.status === 'paid' ? 'success' : order.status === 'cancelled' ? 'danger' : 'warning'}>
                      {order.status}
                    </Badge>
                  </div>

                  <div className="mt-3 space-y-2">
                    {(order.items || []).map((item) => (
                      <div key={item.id} className="flex items-center justify-between text-sm">
                        <span className="text-gray-700">{item.product_name} x{item.quantity}</span>
                        <span className="font-medium text-gray-900">{formatCurrency(item.unit_price * item.quantity)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-3 text-sm">
                    <span className="text-gray-500">{order.payment?.method ? `Paid via ${order.payment.method}` : 'Not paid yet'}</span>
                    <span className="font-semibold text-gray-900">
                      {formatCurrency((order.items || []).reduce((sum, item) => sum + item.unit_price * item.quantity, 0))}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
