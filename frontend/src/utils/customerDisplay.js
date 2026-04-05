const CHANNEL_NAME = 'pos-customer-display'

function postMessage(message) {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return

  const channel = new BroadcastChannel(CHANNEL_NAME)
  channel.postMessage(message)
  channel.close()
}

export function publishCustomerOrder(order) {
  postMessage({ type: 'order_update', order })
}

export function publishCustomerPaymentConfirmed() {
  postMessage({ type: 'payment_confirmed' })
}

export function publishCustomerPaymentRequest(payment) {
  postMessage({ type: 'payment_request', payment })
}

export function clearCustomerDisplay() {
  postMessage({ type: 'order_cleared' })
}
