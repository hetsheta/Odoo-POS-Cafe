import { useEffect, useState } from 'react'
import { CheckCircle, Download } from 'lucide-react'
import { useMutation, useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { paymentsApi, paymentMethodsApi } from '@/api'
import { formatCurrency } from '@/utils'
import { Button, Modal } from '@/components/ui'
import { useCartStore } from '@/store/cartStore'
import { cn } from '@/utils'
import { clearCustomerDisplay, publishCustomerOrder, publishCustomerPaymentConfirmed, publishCustomerPaymentRequest } from '@/utils/customerDisplay'

const METHOD_ICONS = { cash: '💵', digital: '💳', upi: '📱' }

export function PaymentModal({ open, onClose, orderId, total, onSuccess }) {
  const [selectedMethod, setSelectedMethod] = useState(null)
  const [confirmed, setConfirmed] = useState(false)
  const [downloadingReceipt, setDownloadingReceipt] = useState(false)
  const clearCart = useCartStore((s) => s.clearCart)

  const { data: methods = [] } = useQuery({
    queryKey: ['payment-methods'],
    queryFn: paymentMethodsApi.list,
    enabled: open,
  })

  const { data: qrData } = useQuery({
    queryKey: ['qr', total],
    queryFn: () => {
      const upiMethod = methods.find((m) => m.type === 'upi' && m.upi_id)
      return upiMethod ? paymentsApi.qrCode(upiMethod.upi_id, total) : null
    },
    enabled: selectedMethod?.type === 'upi' && open && methods.length > 0,
  })

  const orderItems = useCartStore((s) => s.items)
  const orderNotes = useCartStore((s) => s.notes)

  useEffect(() => {
    if (!(open && selectedMethod?.type === 'upi' && qrData?.qr_base64)) return

    publishCustomerPaymentRequest({
      method: selectedMethod.name,
      qr_base64: qrData.qr_base64,
      upi_id: selectedMethod.upi_id,
      amount: total,
      order: {
        items: orderItems,
        notes: orderNotes,
      },
    })
  }, [open, orderItems, orderNotes, qrData?.qr_base64, selectedMethod, total])

  useEffect(() => {
    if (!open || selectedMethod?.type === 'upi') return

    publishCustomerOrder({
      order_number: orderId ? `Order #${orderId}` : 'Current order',
      items: orderItems,
      notes: orderNotes,
    })
  }, [open, orderId, orderItems, orderNotes, selectedMethod])

  const { mutate: pay, isPending } = useMutation({
    mutationFn: () =>
      paymentsApi.process({ order_id: orderId, method: selectedMethod.type, amount: total }),
    onSuccess: () => {
      publishCustomerPaymentConfirmed()
      setConfirmed(true)
    },
    onError: (e) => toast.error(e || 'Payment failed'),
  })

  const handleClose = () => {
    if (confirmed) {
      clearCart()
      clearCustomerDisplay()
      onSuccess?.()
    } else {
      publishCustomerOrder({
        order_number: orderId ? `Order #${orderId}` : 'Current order',
        items: orderItems,
        notes: orderNotes,
      })
    }
    setSelectedMethod(null)
    setConfirmed(false)
    onClose()
  }

  const enabledMethods = methods.filter((m) => m.is_enabled)

  const handleDownloadReceipt = async () => {
    if (!orderId) return

    try {
      setDownloadingReceipt(true)
      const blob = await paymentsApi.receipt(orderId)
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `order-${orderId}-receipt.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
      toast.success('Receipt downloaded')
    } catch (error) {
      toast.error(error || 'Failed to download receipt')
    } finally {
      setDownloadingReceipt(false)
    }
  }

  if (confirmed) {
    return (
      <Modal open={open} onClose={handleClose} title="Payment confirmed">
        <div className="flex flex-col items-center py-6 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-50">
            <CheckCircle size={32} className="text-green-500" />
          </div>
          <p className="text-lg font-semibold text-gray-900">Payment successful!</p>
          <p className="mt-1 text-sm text-gray-400">
            {formatCurrency(total)} via {selectedMethod?.name}
          </p>
          <div className="mt-6 flex w-full gap-3">
            <Button
              variant="default"
              size="lg"
              className="flex-1 justify-center"
              onClick={handleDownloadReceipt}
              loading={downloadingReceipt}
            >
              <Download size={16} /> Download receipt
            </Button>
            <Button variant="primary" size="lg" className="flex-1 justify-center" onClick={handleClose}>
              Back to Floor View
            </Button>
          </div>
        </div>
      </Modal>
    )
  }

  return (
    <Modal open={open} onClose={handleClose} title="Checkout" size="md">
      {/* Amount */}
      <div className="mb-6 rounded-2xl bg-gray-900 p-6 text-center text-white">
        <p className="text-xs text-gray-400">Total amount due</p>
        <p className="mt-1 text-4xl font-semibold tracking-tight">{formatCurrency(total)}</p>
      </div>

      {/* Payment methods */}
      <p className="mb-3 text-xs font-medium text-gray-500">Select payment method</p>
      {enabledMethods.length === 0 ? (
        <p className="text-sm text-gray-400 text-center py-4">No payment methods enabled. Configure them in Settings.</p>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          {enabledMethods.map((method) => (
            <button
              key={method.id}
              onClick={() => setSelectedMethod(method)}
              className={cn(
                'flex flex-col items-center justify-center rounded-xl border-2 p-4 transition-all',
                selectedMethod?.id === method.id
                  ? 'border-brand-400 bg-brand-50'
                  : 'border-gray-200 bg-white hover:border-gray-300'
              )}
            >
              <span className="text-2xl">{METHOD_ICONS[method.type] || '💰'}</span>
              <span className="mt-1.5 text-xs font-medium text-gray-700">{method.name}</span>
            </button>
          ))}
        </div>
      )}

      {/* UPI QR */}
      {selectedMethod?.type === 'upi' && (
        <div className="mt-4 rounded-xl border border-gray-200 p-4 text-center">
          {qrData?.qr_base64 ? (
            <>
              <img src={qrData.qr_base64} alt="UPI QR" className="mx-auto h-36 w-36 rounded-lg" />
              <p className="mt-2 text-xs text-gray-400">{selectedMethod.upi_id}</p>
              <p className="text-xs text-gray-400">Scan & pay {formatCurrency(total)}</p>
            </>
          ) : (
            <div className="flex h-36 items-center justify-center">
              <p className="text-xs text-gray-400">Loading QR code…</p>
            </div>
          )}
        </div>
      )}

      {/* Validate */}
      <div className="mt-6 flex gap-3">
        <Button variant="default" size="lg" className="flex-1 justify-center" onClick={handleClose}>
          Cancel
        </Button>
        <Button
          variant="primary"
          size="lg"
          className="flex-1 justify-center"
          disabled={!selectedMethod || !orderId}
          loading={isPending}
          onClick={pay}
        >
          {selectedMethod?.type === 'upi' ? 'Confirm Scan' : 'Validate Payment'}
        </Button>
      </div>
    </Modal>
  )
}
