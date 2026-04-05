import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, CheckCircle2, Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'

import { bookingsApi, customersApi, floorsApi } from '@/api'
import { Badge, Button, Empty, Input, Modal, PageHeader, Select, Spinner, Textarea } from '@/components/ui'
import { formatDateTime } from '@/utils'

const EMPTY_FORM = {
  customer_id: '',
  table_id: '',
  guest_name: '',
  guest_phone: '',
  guest_email: '',
  party_size: 2,
  booking_time: '',
  notes: '',
}

const STATUS_VARIANTS = {
  reserved: 'warning',
  seated: 'info',
  completed: 'success',
  cancelled: 'danger',
}

export default function BookingsPage() {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)

  const { data: bookings = [], isLoading } = useQuery({ queryKey: ['bookings'], queryFn: () => bookingsApi.list({}) })
  const { data: customers = [] } = useQuery({ queryKey: ['customers'], queryFn: customersApi.list })
  const { data: floors = [] } = useQuery({ queryKey: ['floors'], queryFn: floorsApi.list })

  const tables = useMemo(() => floors.flatMap((floor) => floor.tables || []), [floors])
  const selectedTable = useMemo(
    () => tables.find((table) => String(table.id) === String(form.table_id)),
    [form.table_id, tables]
  )
  const partySize = Number(form.party_size) || 0
  const capacityError = selectedTable && partySize > selectedTable.seats
    ? `Party size exceeds ${selectedTable.table_number} capacity of ${selectedTable.seats}`
    : ''

  const save = useMutation({
    mutationFn: (payload) => (editing ? bookingsApi.update(editing.id, payload) : bookingsApi.create(payload)),
    onSuccess: () => {
      toast.success(editing ? 'Booking updated' : 'Booking created')
      qc.invalidateQueries(['bookings'])
      qc.invalidateQueries(['floors'])
      setOpen(false)
      setEditing(null)
      setForm(EMPTY_FORM)
    },
    onError: (error) => toast.error(error || 'Failed to save booking'),
  })

  const updateStatus = useMutation({
    mutationFn: ({ id, status }) => bookingsApi.updateStatus(id, status),
    onSuccess: () => {
      toast.success('Booking status updated')
      qc.invalidateQueries(['bookings'])
      qc.invalidateQueries(['floors'])
    },
    onError: (error) => toast.error(error || 'Failed to update booking'),
  })

  const remove = useMutation({
    mutationFn: bookingsApi.remove,
    onSuccess: () => {
      toast.success('Booking cancelled')
      qc.invalidateQueries(['bookings'])
      qc.invalidateQueries(['floors'])
    },
    onError: (error) => toast.error(error || 'Failed to cancel booking'),
  })

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setOpen(true)
  }

  const openEdit = (booking) => {
    setEditing(booking)
    setForm({
      customer_id: booking.customer_id || '',
      table_id: booking.table_id || '',
      guest_name: booking.guest_name || '',
      guest_phone: booking.guest_phone || '',
      guest_email: booking.guest_email || '',
      party_size: booking.party_size || 2,
      booking_time: booking.booking_time ? booking.booking_time.slice(0, 16) : '',
      notes: booking.notes || '',
    })
    setOpen(true)
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <PageHeader
        title="Bookings"
        subtitle="Manage reservations and seated guests"
        actions={<Button variant="primary" size="sm" onClick={openCreate}><Plus size={14} /> Add booking</Button>}
      />

      <div className="flex-1 overflow-y-auto p-6">
        {isLoading ? (
          <div className="flex h-full items-center justify-center"><Spinner size={24} /></div>
        ) : bookings.length === 0 ? (
          <Empty icon={CalendarDays} title="No bookings yet" description="Create a reservation or walk-in booking." action={<Button variant="primary" size="sm" onClick={openCreate}><Plus size={14} /> Add booking</Button>} />
        ) : (
          <div className="space-y-4">
            {bookings.map((booking) => (
              <div key={booking.id} className="card p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-3">
                      <p className="text-base font-semibold text-gray-900">{booking.guest_name}</p>
                      <Badge variant={STATUS_VARIANTS[booking.status] || 'default'}>{booking.status}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-gray-500">
                      {booking.party_size} guests • {booking.table?.table_number || 'No table assigned'}
                    </p>
                    <p className="text-sm text-gray-500">{formatDateTime(booking.booking_time)}</p>
                    {(booking.guest_phone || booking.guest_email) && (
                      <p className="mt-2 text-sm text-gray-500">{booking.guest_phone || booking.guest_email}</p>
                    )}
                    {booking.notes && <p className="mt-3 rounded-xl bg-gray-50 px-3 py-2 text-sm text-gray-600">{booking.notes}</p>}
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    {booking.status === 'reserved' && (
                      <Button size="sm" variant="default" onClick={() => updateStatus.mutate({ id: booking.id, status: 'seated' })}>
                        <CheckCircle2 size={13} /> Seat
                      </Button>
                    )}
                    {booking.status !== 'completed' && booking.status !== 'cancelled' && (
                      <Button size="sm" variant="default" onClick={() => updateStatus.mutate({ id: booking.id, status: 'completed' })}>
                        Complete
                      </Button>
                    )}
                    <Button size="sm" variant="default" onClick={() => openEdit(booking)}>Edit</Button>
                    <Button size="sm" variant="danger" onClick={() => { if (confirm('Cancel this booking?')) remove.mutate(booking.id) }}>
                      <Trash2 size={13} />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit booking' : 'Add booking'} size="lg">
        <form
          className="grid grid-cols-2 gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (capacityError) {
              toast.error(capacityError)
              return
            }
            save.mutate({
              ...form,
              customer_id: form.customer_id || null,
              table_id: form.table_id || null,
              party_size: Number(form.party_size),
              guest_phone: form.guest_phone || null,
              guest_email: form.guest_email || null,
              notes: form.notes || null,
              booking_time: new Date(form.booking_time).toISOString(),
            })
          }}
        >
          <Select label="Customer" value={form.customer_id} onChange={(event) => setForm({ ...form, customer_id: event.target.value })}>
            <option value="">Walk-in / guest</option>
            {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
          </Select>
          <Select label="Table" value={form.table_id} onChange={(event) => setForm({ ...form, table_id: event.target.value })}>
            <option value="">No table assigned</option>
            {tables.filter((table) => table.is_active).map((table) => <option key={table.id} value={table.id}>{table.table_number} ({table.seats} seats)</option>)}
          </Select>
          <Input label="Guest name" value={form.guest_name} onChange={(event) => setForm({ ...form, guest_name: event.target.value })} required />
          <Input label="Party size" type="number" min="1" value={form.party_size} onChange={(event) => setForm({ ...form, party_size: event.target.value })} />
          <Input label="Guest phone" value={form.guest_phone} onChange={(event) => setForm({ ...form, guest_phone: event.target.value })} />
          <Input label="Guest email" type="email" value={form.guest_email} onChange={(event) => setForm({ ...form, guest_email: event.target.value })} />
          <div className="col-span-2">
            <Input label="Booking time" type="datetime-local" value={form.booking_time} onChange={(event) => setForm({ ...form, booking_time: event.target.value })} required />
          </div>
          <div className="col-span-2">
            <Textarea label="Notes" rows={3} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
          </div>
          {capacityError && (
            <div className="col-span-2 rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-600">
              {capacityError}
            </div>
          )}
          <div className="col-span-2 flex justify-end gap-3">
            <Button variant="default" type="button" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={save.isPending}>{editing ? 'Save changes' : 'Create booking'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
