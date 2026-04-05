import { useQuery } from '@tanstack/react-query'
import { sessionsApi } from '@/api'
import { useSession } from '@/hooks/useSession'
import { PageHeader, Badge, Spinner, Empty, Button } from '@/components/ui'
import { History, Power } from 'lucide-react'
import { formatCurrency, formatDateTime } from '@/utils'

export default function SessionsPage() {
  const { data: sessions = [], isLoading } = useQuery({ queryKey: ['sessions-all'], queryFn: sessionsApi.all })
  const { session, openSession, closeSession, isOpening, isClosing } = useSession()

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <PageHeader
        title="POS Sessions"
        subtitle="View shift history and manage current session"
        actions={
          session ? (
            <Button variant="danger" size="sm" loading={isClosing} onClick={() => closeSession(session.id)}>
              <Power size={14} /> Close session #{session.id}
            </Button>
          ) : (
            <Button variant="primary" size="sm" loading={isOpening} onClick={openSession}>
              <Power size={14} /> Open session
            </Button>
          )
        }
      />

      {/* Current session banner */}
      {session && (
        <div className="border-b border-green-100 bg-green-50 px-6 py-3">
          <div className="flex items-center gap-3">
            <span className="flex h-2 w-2 rounded-full bg-green-500 animate-pulse" />
            <div>
              <span className="text-sm font-medium text-green-800">Session #{session.id} is open</span>
              <span className="ml-2 text-xs text-green-600">Opened {formatDateTime(session.opened_at)}</span>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-6">
        {isLoading ? (
          <div className="flex h-full items-center justify-center"><Spinner size={24} /></div>
        ) : sessions.length === 0 ? (
          <Empty icon={History} title="No sessions yet" description="Open your first POS session to start taking orders." />
        ) : (
          <div className="card overflow-hidden">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-100">
                  {['Session', 'Opened', 'Closed', 'Sales', 'Status'].map((h) => (
                    <th key={h} className="px-5 py-3 text-left font-medium text-gray-400">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {sessions.map((s) => (
                  <tr key={s.id} className="hover:bg-gray-50/50">
                    <td className="px-5 py-3 font-medium text-gray-800">#{s.id}</td>
                    <td className="px-5 py-3 text-gray-500">{formatDateTime(s.opened_at)}</td>
                    <td className="px-5 py-3 text-gray-500">{s.closed_at ? formatDateTime(s.closed_at) : '—'}</td>
                    <td className="px-5 py-3 font-medium text-gray-800">{formatCurrency(s.closing_sale_amount || 0)}</td>
                    <td className="px-5 py-3">
                      {s.is_open ? (
                        <Badge variant="success">Open</Badge>
                      ) : (
                        <Badge variant="default">Closed</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
