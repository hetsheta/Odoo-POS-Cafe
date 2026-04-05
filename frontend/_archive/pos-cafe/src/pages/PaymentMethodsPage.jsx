import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { paymentMethodsApi } from '@/api'
import { Button, Modal, Input, Select, Toggle, PageHeader, Empty, Badge } from '@/components/ui'
import { CreditCard, Plus, QrCode, Banknote, Wallet } from 'lucide-react'
import toast from 'react-hot-toast'

const TYPE_INFO = {
  cash:    { label: 'Cash',           icon: Banknote,  color: 'bg-green-50 text-green-600' },
  digital: { label: 'Card / Digital', icon: CreditCard,color: 'bg-blue-50 text-blue-600' },
  upi:     { label: 'UPI QR',         icon: QrCode,    color: 'bg-purple-50 text-purple-600' },
}

export default function PaymentMethodsPage() {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: '', type: 'cash', upi_id: '' })

  const { data: methods = [], isLoading } = useQuery({ queryKey: ['payment-methods'], queryFn: paymentMethodsApi.list })

  const create = useMutation({
    mutationFn: paymentMethodsApi.create,
    onSuccess: () => { toast.success('Payment method added'); qc.invalidateQueries(['payment-methods']); setOpen(false); setForm({ name: '', type: 'cash', upi_id: '' }) },
    onError: (e) => toast.error(e),
  })

  const toggle = useMutation({
    mutationFn: paymentMethodsApi.toggle,
    onSuccess: () => qc.invalidateQueries(['payment-methods']),
    onError: (e) => toast.error(e),
  })

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <PageHeader
        title="Payment Methods"
        subtitle="Configure accepted payment types"
        actions={<Button variant="primary" size="sm" onClick={() => setOpen(true)}><Plus size={14} /> Add method</Button>}
      />

      <div className="flex-1 overflow-y-auto p-6">
        {isLoading ? null : methods.length === 0 ? (
          <Empty icon={CreditCard} title="No payment methods" description="Add at least one payment method to enable checkout." />
        ) : (
          <div className="space-y-3">
            {methods.map((m) => {
              const info = TYPE_INFO[m.type] || { label: m.type, icon: Wallet, color: 'bg-gray-50 text-gray-600' }
              const Icon = info.icon
              return (
                <div key={m.id} className="card flex items-center gap-4 px-5 py-4">
                  <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${info.color}`}>
                    <Icon size={18} strokeWidth={1.5} />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-gray-800">{m.name}</p>
                      <Badge variant={m.is_enabled ? 'success' : 'default'}>
                        {m.is_enabled ? 'Enabled' : 'Disabled'}
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-400">
                      {info.label}
                      {m.type === 'upi' && m.upi_id && ` · ${m.upi_id}`}
                    </p>
                  </div>
                  <Toggle checked={m.is_enabled} onChange={() => toggle.mutate(m.id)} />
                </div>
              )
            })}
          </div>
        )}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Add payment method">
        <form onSubmit={(e) => { e.preventDefault(); create.mutate(form) }} className="space-y-4">
          <Input label="Display name" placeholder="e.g. Cash, PhonePe UPI" value={form.name} onChange={set('name')} required />
          <Select label="Type" value={form.type} onChange={set('type')}>
            <option value="cash">Cash</option>
            <option value="digital">Digital / Card</option>
            <option value="upi">UPI QR</option>
          </Select>
          {form.type === 'upi' && (
            <Input label="UPI ID" placeholder="yourname@bank" value={form.upi_id} onChange={set('upi_id')} />
          )}
          <div className="flex justify-end gap-3">
            <Button variant="default" type="button" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={create.isPending}>Add method</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
