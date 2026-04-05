import { useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { kdsApi } from '@/api'
import { useKDSWebSocket } from '@/hooks/useKDSWebSocket'
import { formatTime, statusColor, cn } from '@/utils'
import { Spinner, Empty, Badge } from '@/components/ui'
import { ChefHat, Wifi, WifiOff, CheckCheck } from 'lucide-react'
import toast from 'react-hot-toast'

const COLUMNS = [
  { key: 'to_cook',   label: 'To Cook',   color: 'bg-blue-50 border-blue-200',   header: 'bg-blue-100 text-blue-700' },
  { key: 'preparing', label: 'Preparing', color: 'bg-amber-50 border-amber-200', header: 'bg-amber-100 text-amber-700' },
  { key: 'completed', label: 'Completed', color: 'bg-green-50 border-green-200', header: 'bg-green-100 text-green-700' },
]

export default function KDSPage() {
  const qc = useQueryClient()
  const [wsConnected, setWsConnected] = useState(false)

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['kds'],
    queryFn: kdsApi.list,
    refetchInterval: 10_000,
  })

  // WebSocket for real-time updates
  const onMessage = useCallback((msg) => {
    if (msg.event === 'new_order') {
      toast('New order: ' + msg.order_number, { icon: '🔔' })
      qc.invalidateQueries(['kds'])
    }
  }, [qc])

  useKDSWebSocket(onMessage)

  const advance = useMutation({
    mutationFn: ({ id, currentStatus }) => {
      const next = currentStatus === 'to_cook' ? 'preparing' : 'completed'
      return kdsApi.advance(id, next)
    },
    onSuccess: () => qc.invalidateQueries(['kds']),
    onError: (e) => toast.error(e),
  })

  const markItem = useMutation({
    mutationFn: ({ ticketId, itemId }) => kdsApi.markItem(ticketId, itemId),
    onSuccess: () => qc.invalidateQueries(['kds']),
  })

  const grouped = COLUMNS.reduce((acc, col) => {
    acc[col.key] = tickets.filter((t) => t.status === col.key)
    return acc
  }, {})

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-gray-50">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-100 bg-white px-6 py-3">
        <div className="flex items-center gap-2.5">
          <ChefHat size={18} className="text-brand-400" />
          <span className="text-sm font-semibold text-gray-900">Kitchen Display</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs text-gray-400">
            {wsConnected ? (
              <><Wifi size={12} className="text-green-500" /> Live</>
            ) : (
              <><WifiOff size={12} className="text-gray-300" /> Offline</>
            )}
          </span>
          <span className="badge bg-gray-100 text-gray-500">
            {tickets.filter(t => t.status !== 'completed').length} active
          </span>
        </div>
      </div>

      {/* Columns */}
      {isLoading ? (
        <div className="flex flex-1 items-center justify-center"><Spinner size={24} /></div>
      ) : (
        <div className="flex flex-1 gap-4 overflow-hidden p-4">
          {COLUMNS.map((col) => (
            <div key={col.key} className="flex flex-1 flex-col overflow-hidden rounded-xl border border-gray-200 bg-white">
              {/* Column header */}
              <div className={cn('flex items-center justify-between rounded-t-xl px-4 py-2.5', col.header)}>
                <span className="text-xs font-semibold">{col.label}</span>
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/60 text-[10px] font-bold">
                  {grouped[col.key].length}
                </span>
              </div>

              {/* Tickets */}
              <div className="flex-1 overflow-y-auto space-y-3 p-3">
                {grouped[col.key].length === 0 ? (
                  <div className="flex h-32 items-center justify-center">
                    <p className="text-xs text-gray-400">No orders</p>
                  </div>
                ) : (
                  grouped[col.key].map((ticket) => (
                    <KDSTicket
                      key={ticket.id}
                      ticket={ticket}
                      onAdvance={() => advance.mutate({ id: ticket.id, currentStatus: ticket.status })}
                      onMarkItem={(itemId) => markItem.mutate({ ticketId: ticket.id, itemId })}
                    />
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function KDSTicket({ ticket, onAdvance, onMarkItem }) {
  const isCompleted = ticket.status === 'completed'
  const order = ticket.order

  return (
    <div className={cn('ticket-enter rounded-xl border p-3 transition-all', isCompleted ? 'border-green-100 bg-green-50/50 opacity-75' : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm')}>
      {/* Ticket header */}
      <div className="mb-2.5 flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold text-brand-400">{order?.order_number}</p>
          {order?.table_id && (
            <p className="text-[10px] text-gray-400">Table #{order.table_id}</p>
          )}
        </div>
        <div className="text-right">
          <p className="text-[10px] text-gray-400">{formatTime(ticket.sent_at)}</p>
          {!isCompleted && (
            <button
              onClick={onAdvance}
              className="mt-1 flex items-center gap-1 rounded-lg bg-gray-900 px-2 py-1 text-[10px] font-medium text-white hover:bg-brand-400 transition-colors"
            >
              <CheckCheck size={10} />
              {ticket.status === 'to_cook' ? 'Start' : 'Done'}
            </button>
          )}
        </div>
      </div>

      {/* Items */}
      <ul className="space-y-1.5">
        {order?.items?.map((item) => (
          <li
            key={item.id}
            onClick={() => !isCompleted && onMarkItem(item.id)}
            className={cn(
              'flex items-center justify-between rounded-lg px-2 py-1.5 text-xs transition-all',
              item.is_prepared
                ? 'bg-green-50 text-green-600 line-through'
                : 'bg-gray-50 text-gray-700 cursor-pointer hover:bg-gray-100'
            )}
          >
            <span>{item.product_name}</span>
            <span className="font-semibold">×{item.quantity}</span>
          </li>
        ))}
      </ul>

      {order?.notes && (
        <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1.5 text-[10px] text-amber-700">
          📝 {order.notes}
        </p>
      )}
    </div>
  )
}
