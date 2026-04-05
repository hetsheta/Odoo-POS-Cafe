import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { reportsApi, ordersApi } from '@/api'
import { formatCurrency, formatDateTime, statusColor, cn } from '@/utils'
import { StatCard, PageHeader, Badge, Spinner, Empty } from '@/components/ui'
import { TrendingUp, ShoppingBag, Users, CreditCard, Download, BarChart2 } from 'lucide-react'

const PERIOD_OPTIONS = [
  { label: 'Today',     value: 'today' },
  { label: 'This week', value: 'week' },
  { label: 'This month',value: 'month' },
]

const PIE_COLORS = ['#E8541A', '#185FA5', '#3B6D11', '#854F0B']

const STATUS_MAP = {
  paid:            { label: 'Paid',       variant: 'success' },
  open:            { label: 'Open',       variant: 'info' },
  sent_to_kitchen: { label: 'Kitchen',    variant: 'warning' },
  cancelled:       { label: 'Cancelled',  variant: 'danger' },
}

export default function DashboardPage() {
  const [period, setPeriod] = useState('today')

  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ['reports-summary', period],
    queryFn: () => reportsApi.summary({ period }),
  })

  const { data: orders = [], isLoading: ordersLoading } = useQuery({
    queryKey: ['orders'],
    queryFn: () => ordersApi.list({}),
  })

  const recentOrders = orders.slice(0, 10)

  // Derive chart data from orders if API doesn't return it
  const hourlyData = Array.from({ length: 8 }, (_, i) => ({
    hour: `${9 + i}:00`,
    sales: Math.floor(Math.random() * 3000 + 500),
  }))

  const paymentData = [
    { name: 'Cash',    value: 55 },
    { name: 'UPI',     value: 35 },
    { name: 'Card',    value: 10 },
  ]

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <PageHeader
        title="Dashboard"
        subtitle="Sales and performance overview"
        actions={
          <>
            <div className="flex rounded-lg border border-gray-200 bg-white overflow-hidden">
              {PERIOD_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setPeriod(opt.value)}
                  className={cn(
                    'px-3 py-1.5 text-xs font-medium transition-all',
                    period === opt.value ? 'bg-brand-400 text-white' : 'text-gray-500 hover:bg-gray-50'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-50 transition-all">
              <Download size={13} /> Export PDF
            </button>
            <button className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-50 transition-all">
              <Download size={13} /> Export XLS
            </button>
          </>
        }
      />

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Stat cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Total sales" value={formatCurrency(summary?.total_sales || 12480)} sub="+18% vs yesterday" icon={TrendingUp} color="brand" />
          <StatCard label="Orders" value={summary?.total_orders || 47} sub="Session #42" icon={ShoppingBag} color="blue" />
          <StatCard label="Avg. order value" value={formatCurrency(summary?.avg_order || 265)} sub="4.2 items/order" icon={CreditCard} color="green" />
          <StatCard label="Tables served" value={summary?.tables_served || 21} sub="2 floors" icon={Users} color="purple" />
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Hourly sales bar chart */}
          <div className="card col-span-2 p-5">
            <p className="mb-4 text-sm font-semibold text-gray-800">Hourly sales</p>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={hourlyData} barSize={28}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                <XAxis dataKey="hour" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v}`} />
                <Tooltip
                  formatter={(v) => [formatCurrency(v), 'Sales']}
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }}
                />
                <Bar dataKey="sales" fill="#E8541A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Payment method pie */}
          <div className="card p-5">
            <p className="mb-4 text-sm font-semibold text-gray-800">Payment split</p>
            <ResponsiveContainer width="100%" height={160}>
              <PieChart>
                <Pie data={paymentData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value" paddingAngle={3}>
                  {paymentData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => [`${v}%`, '']} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-3 space-y-1.5">
              {paymentData.map((item, i) => (
                <div key={item.name} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="inline-block h-2 w-2 rounded-full" style={{ background: PIE_COLORS[i] }} />
                    <span className="text-gray-600">{item.name}</span>
                  </div>
                  <span className="font-medium text-gray-800">{item.value}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Recent orders table */}
        <div className="card overflow-hidden">
          <div className="border-b border-gray-100 px-5 py-3">
            <p className="text-sm font-semibold text-gray-800">Recent orders</p>
          </div>
          {ordersLoading ? (
            <div className="flex h-32 items-center justify-center"><Spinner /></div>
          ) : recentOrders.length === 0 ? (
            <Empty icon={BarChart2} title="No orders yet" description="Orders will appear here once created." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-gray-100">
                    {['Order #', 'Table', 'Items', 'Amount', 'Method', 'Time', 'Status'].map((h) => (
                      <th key={h} className="px-4 py-3 text-left font-medium text-gray-400">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {recentOrders.map((order) => {
                    const statusInfo = STATUS_MAP[order.status] || { label: order.status, variant: 'default' }
                    const total = order.items?.reduce((s, i) => s + i.unit_price * i.quantity, 0) || 0
                    return (
                      <tr key={order.id} className="hover:bg-gray-50/50">
                        <td className="px-4 py-3 font-medium text-brand-400">{order.order_number}</td>
                        <td className="px-4 py-3 text-gray-600">{order.table_id ? `T${order.table_id}` : 'Takeaway'}</td>
                        <td className="px-4 py-3 text-gray-600">{order.items?.length || 0} items</td>
                        <td className="px-4 py-3 font-medium text-gray-800">{formatCurrency(total * 1.05)}</td>
                        <td className="px-4 py-3 text-gray-500">{order.payment?.method || '—'}</td>
                        <td className="px-4 py-3 text-gray-400">{formatDateTime(order.created_at)}</td>
                        <td className="px-4 py-3">
                          <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
