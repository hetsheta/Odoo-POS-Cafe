import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { TrendingUp, ShoppingBag, Users, CreditCard, Download, BarChart2, Layers3, Trophy, UserRound } from 'lucide-react'
import toast from 'react-hot-toast'

import { ordersApi, reportsApi } from '@/api'
import { formatCurrency, formatDateTime, formatHourBucket, cn } from '@/utils'
import { StatCard, PageHeader, Badge, Spinner, Empty, Modal, Button } from '@/components/ui'

const PERIOD_OPTIONS = [
  { label: 'Today', value: 'today' },
  { label: 'This week', value: 'week' },
  { label: 'This month', value: 'month' },
]

const PIE_COLORS = ['#E8541A', '#185FA5', '#3B6D11', '#854F0B']

const STATUS_MAP = {
  paid: { label: 'Paid', variant: 'success' },
  open: { label: 'Open', variant: 'info' },
  sent_to_kitchen: { label: 'Kitchen', variant: 'warning' },
  cancelled: { label: 'Cancelled', variant: 'danger' },
}

function getBounds(period, offset = 0) {
  const now = new Date()
  const end = new Date(now)
  const start = new Date(now)

  if (period === 'today') {
    start.setHours(0, 0, 0, 0)
    end.setHours(23, 59, 59, 999)
    start.setDate(start.getDate() + offset)
    end.setDate(end.getDate() + offset)
    return { start, end }
  }

  if (period === 'week') {
    start.setDate(start.getDate() - 6 + offset * 7)
    start.setHours(0, 0, 0, 0)
    end.setDate(end.getDate() + offset * 7)
    end.setHours(23, 59, 59, 999)
    return { start, end }
  }

  const baseMonth = new Date(now.getFullYear(), now.getMonth() + offset, 1)
  return {
    start: new Date(baseMonth.getFullYear(), baseMonth.getMonth(), 1, 0, 0, 0, 0),
    end: new Date(baseMonth.getFullYear(), baseMonth.getMonth() + 1, 0, 23, 59, 59, 999),
  }
}

function getDayBounds(offset = 0) {
  const now = new Date()
  const start = new Date(now)
  const end = new Date(now)
  start.setHours(0, 0, 0, 0)
  end.setHours(23, 59, 59, 999)
  start.setDate(start.getDate() + offset)
  end.setDate(end.getDate() + offset)
  return { start, end }
}

function filterOrdersByPeriod(orders, period, offset = 0) {
  const { start, end } = getBounds(period, offset)
  return orders.filter((order) => {
    const createdAt = new Date(order.created_at)
    if (Number.isNaN(createdAt.getTime())) return false
    return createdAt >= start && createdAt <= end
  })
}

function filterOrdersByDay(orders, offset = 0) {
  const { start, end } = getDayBounds(offset)
  return orders.filter((order) => {
    const createdAt = new Date(order.created_at)
    if (Number.isNaN(createdAt.getTime())) return false
    return createdAt >= start && createdAt <= end
  })
}

function getOrderTotal(order) {
  return order.items?.reduce((sum, item) => sum + item.unit_price * item.quantity, 0) || 0
}

function downloadBlob(data, filename) {
  const blob = data instanceof Blob ? data : new Blob([data])
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

function formatChange(current, previous) {
  if (!previous) return { text: current ? '+100%' : '0%', tone: current ? 'text-green-600' : 'text-gray-400' }
  const delta = ((current - previous) / previous) * 100
  return {
    text: `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}%`,
    tone: delta >= 0 ? 'text-green-600' : 'text-red-500',
  }
}

export default function DashboardPage() {
  const [period, setPeriod] = useState('today')
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [exporting, setExporting] = useState(null)

  const { data: orders = [], isLoading: ordersLoading } = useQuery({
    queryKey: ['orders', period],
    queryFn: () => ordersApi.list({}),
  })

  const filteredOrders = useMemo(() => filterOrdersByPeriod(orders, period), [orders, period])
  const yesterdayOrders = useMemo(() => filterOrdersByDay(orders, -1), [orders])
  const paidOrders = filteredOrders.filter((order) => order.status === 'paid')
  const yesterdayPaidOrders = yesterdayOrders.filter((order) => order.status === 'paid')
  const recentOrders = [...filteredOrders].sort((left, right) => new Date(right.created_at) - new Date(left.created_at)).slice(0, 10)

  const totalSales = paidOrders.reduce((sum, order) => sum + getOrderTotal(order), 0)
  const yesterdaySales = yesterdayPaidOrders.reduce((sum, order) => sum + getOrderTotal(order), 0)
  const avgOrderValue = paidOrders.length ? totalSales / paidOrders.length : 0
  const tablesServed = new Set(filteredOrders.filter((order) => order.table_id).map((order) => order.table_id)).size
  const salesChange = formatChange(totalSales, yesterdaySales)

  const hourlyData = useMemo(() => {
    const hourlyBuckets = new Map()
    filteredOrders.forEach((order) => {
      const createdAt = new Date(order.created_at)
      if (Number.isNaN(createdAt.getTime())) return
      const hourLabel = `${formatHourBucket(order.created_at)}:00`
      hourlyBuckets.set(hourLabel, (hourlyBuckets.get(hourLabel) || 0) + getOrderTotal(order))
    })
    return Array.from(hourlyBuckets.entries())
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([hour, sales]) => ({ hour, sales }))
  }, [filteredOrders])

  const paymentData = useMemo(() => {
    const paymentBuckets = new Map()
    paidOrders.forEach((order) => {
      const method = order.payment?.method || 'Unknown'
      paymentBuckets.set(method, (paymentBuckets.get(method) || 0) + getOrderTotal(order))
    })
    return Array.from(paymentBuckets.entries()).map(([name, value]) => ({ name, value }))
  }, [paidOrders])

  const topProduct = useMemo(() => {
    const buckets = new Map()
    paidOrders.forEach((order) => {
      order.items?.forEach((item) => {
        const current = buckets.get(item.product_name) || { name: item.product_name, qty: 0, sales: 0 }
        current.qty += item.quantity
        current.sales += item.unit_price * item.quantity
        buckets.set(item.product_name, current)
      })
    })
    return Array.from(buckets.values()).sort((left, right) => right.qty - left.qty)[0] || null
  }, [paidOrders])

  const topCategory = useMemo(() => {
    const buckets = new Map()
    paidOrders.forEach((order) => {
      order.items?.forEach((item) => {
        const categoryName = item.category_name || 'Uncategorized'
        const current = buckets.get(categoryName) || { name: categoryName, qty: 0, sales: 0 }
        current.qty += item.quantity
        current.sales += item.unit_price * item.quantity
        buckets.set(categoryName, current)
      })
    })
    return Array.from(buckets.values()).sort((left, right) => right.sales - left.sales)[0] || null
  }, [paidOrders])

  const topCashier = useMemo(() => {
    const buckets = new Map()
    paidOrders.forEach((order) => {
      const key = order.cashier?.name || order.cashier_name || (order.is_self_order ? 'Self-order' : 'Staff')
      const current = buckets.get(key) || { name: key, orders: 0, sales: 0 }
      current.orders += 1
      current.sales += getOrderTotal(order)
      buckets.set(key, current)
    })
    return Array.from(buckets.values()).sort((left, right) => right.sales - left.sales)[0] || null
  }, [paidOrders])

  const handleExport = async (format) => {
    try {
      setExporting(format)
      const data = await reportsApi.export(format, { period })
      downloadBlob(data, `orders-report-${period}.${format}`)
      toast.success(`${format.toUpperCase()} exported`)
    } catch (error) {
      toast.error(error || `Failed to export ${format.toUpperCase()}`)
    } finally {
      setExporting(null)
    }
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <PageHeader
        title="Dashboard"
        subtitle="Sales and performance overview"
        actions={
          <>
            <div className="flex overflow-hidden rounded-lg border border-gray-200 bg-white">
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
            <Button variant="default" size="sm" loading={exporting === 'pdf'} onClick={() => handleExport('pdf')}>
              <Download size={13} /> Export PDF
            </Button>
            <Button variant="default" size="sm" loading={exporting === 'xlsx'} onClick={() => handleExport('xlsx')}>
              <Download size={13} /> Export XLSX
            </Button>
          </>
        }
      />

      <div className="flex-1 space-y-6 overflow-y-auto p-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Total sales" value={formatCurrency(totalSales)} sub={`${paidOrders.length} paid orders`} icon={TrendingUp} color="brand" />
          <StatCard label="Orders" value={filteredOrders.length} sub={`${filteredOrders.filter((order) => order.status === 'open').length} open orders`} icon={ShoppingBag} color="blue" />
          <StatCard label="Avg. order value" value={formatCurrency(avgOrderValue)} sub={paidOrders.length ? 'Based on paid orders' : 'No paid orders yet'} icon={CreditCard} color="green" />
          <StatCard label="Tables served" value={tablesServed} sub={tablesServed ? 'Unique tables in period' : 'No table orders yet'} icon={Users} color="purple" />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          <InsightCard
            title="Compare with last day"
            value={salesChange.text}
            helper={`Yesterday sales ${formatCurrency(yesterdaySales)}`}
            icon={TrendingUp}
            tone={salesChange.tone}
          />
          <InsightCard
            title="Top product"
            value={topProduct?.name || 'No sales yet'}
            helper={topProduct ? `${topProduct.qty} sold · ${formatCurrency(topProduct.sales)}` : 'Wait for paid orders'}
            icon={Trophy}
          />
          <InsightCard
            title="Top category"
            value={topCategory?.name || 'No sales yet'}
            helper={topCategory ? formatCurrency(topCategory.sales) : 'Wait for paid orders'}
            icon={Layers3}
          />
          <InsightCard
            title="Best performer"
            value={topCashier?.name || 'No staff data'}
            helper={topCashier ? `${topCashier.orders} paid orders · ${formatCurrency(topCashier.sales)}` : 'Appears once orders are paid'}
            icon={UserRound}
          />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="card col-span-2 p-5">
            <p className="mb-4 text-sm font-semibold text-gray-800">Hourly sales</p>
            {ordersLoading ? (
              <div className="flex h-[200px] items-center justify-center"><Spinner /></div>
            ) : hourlyData.length === 0 ? (
              <Empty icon={BarChart2} title="No sales data" description="Hourly sales will appear once orders are created." />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={hourlyData} barSize={28}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                  <XAxis dataKey="hour" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} tickFormatter={(value) => `₹${value}`} />
                  <Tooltip formatter={(value) => [formatCurrency(value), 'Sales']} contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }} />
                  <Bar dataKey="sales" fill="#E8541A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="card p-5">
            <p className="mb-4 text-sm font-semibold text-gray-800">Payment split</p>
            {ordersLoading ? (
              <div className="flex h-[200px] items-center justify-center"><Spinner /></div>
            ) : paymentData.length === 0 ? (
              <Empty icon={CreditCard} title="No payment data" description="Payment split will appear after paid orders are recorded." />
            ) : (
              <>
                <ResponsiveContainer width="100%" height={160}>
                  <PieChart>
                    <Pie data={paymentData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value" paddingAngle={3}>
                      {paymentData.map((_, index) => <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(value) => [formatCurrency(value), 'Sales']} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="mt-3 space-y-1.5">
                  {paymentData.map((item, index) => (
                    <div key={item.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="inline-block h-2 w-2 rounded-full" style={{ background: PIE_COLORS[index % PIE_COLORS.length] }} />
                        <span className="text-gray-600">{item.name}</span>
                      </div>
                      <span className="font-medium text-gray-800">{formatCurrency(item.value)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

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
                    {['Order #', 'Table', 'Items', 'Amount', 'Method', 'Time', 'Status'].map((heading) => (
                      <th key={heading} className="px-4 py-3 text-left font-medium text-gray-400">{heading}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {recentOrders.map((order) => {
                    const statusInfo = STATUS_MAP[order.status] || { label: order.status, variant: 'default' }
                    return (
                      <tr key={order.id} className="hover:bg-gray-50/50">
                        <td className="px-4 py-3">
                          <button onClick={() => setSelectedOrder(order)} className="font-medium text-brand-400 hover:underline">
                            {order.order_number}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-gray-600">{order.table_id ? `T${order.table_id}` : 'Takeaway'}</td>
                        <td className="px-4 py-3 text-gray-600">{order.items?.length || 0} items</td>
                        <td className="px-4 py-3 font-medium text-gray-800">{formatCurrency(getOrderTotal(order))}</td>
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

      <Modal open={Boolean(selectedOrder)} onClose={() => setSelectedOrder(null)} title={selectedOrder?.order_number || 'Order Details'} size="lg">
        {selectedOrder && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-gray-400">Status</p>
                <Badge variant={(STATUS_MAP[selectedOrder.status] || { variant: 'default' }).variant}>
                  {(STATUS_MAP[selectedOrder.status] || { label: selectedOrder.status }).label}
                </Badge>
              </div>
              <div>
                <p className="text-xs text-gray-400">Created</p>
                <p className="text-gray-700">{formatDateTime(selectedOrder.created_at)}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Table</p>
                <p className="text-gray-700">{selectedOrder.table_id ? `Table ${selectedOrder.table_id}` : 'Takeaway'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Payment Method</p>
                <p className="text-gray-700">{selectedOrder.payment?.method || 'Not paid yet'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Customer</p>
                <p className="text-gray-700">{selectedOrder.customer_name || 'Walk-in / not captured'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Contact</p>
                <p className="text-gray-700">{selectedOrder.customer_phone || selectedOrder.customer_email || 'Not available'}</p>
              </div>
            </div>

            <div className="rounded-xl border border-gray-100">
              <div className="border-b border-gray-100 px-4 py-3 text-sm font-medium text-gray-800">Items</div>
              <div className="divide-y divide-gray-50">
                {selectedOrder.items?.map((item) => (
                  <div key={item.id} className="flex items-center justify-between px-4 py-3 text-sm">
                    <div>
                      <p className="font-medium text-gray-800">{item.product_name}</p>
                      {item.variant_info && <p className="text-xs text-gray-400">{item.variant_info}</p>}
                    </div>
                    <div className="text-right">
                      <p className="text-gray-700">x{item.quantity}</p>
                      <p className="font-medium text-gray-900">{formatCurrency(item.unit_price * item.quantity)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {selectedOrder.notes && (
              <div>
                <p className="text-xs text-gray-400">Notes</p>
                <p className="rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-700">{selectedOrder.notes}</p>
              </div>
            )}

            <div className="flex justify-between border-t border-gray-100 pt-4 text-sm font-semibold">
              <span>Total</span>
              <span>{formatCurrency(getOrderTotal(selectedOrder))}</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

function InsightCard({ title, value, helper, icon: Icon, tone = 'text-gray-900' }) {
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-gray-400">{title}</p>
          <p className={cn('mt-2 text-lg font-semibold', tone)}>{value}</p>
          <p className="mt-1 text-xs text-gray-500">{helper}</p>
        </div>
        <div className="rounded-xl bg-gray-50 p-2 text-gray-500">
          <Icon size={18} />
        </div>
      </div>
    </div>
  )
}
