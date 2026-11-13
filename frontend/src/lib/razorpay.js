export function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay)
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-tamim-razorpay]')
    if (existing) {
      existing.addEventListener('load', () => resolve(window.Razorpay))
      existing.addEventListener('error', () => reject(new Error('Razorpay failed to load')))
      return
    }
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.async = true
    script.dataset.tamimRazorpay = '1'
    script.onload = () => resolve(window.Razorpay)
    script.onerror = () => reject(new Error('Razorpay failed to load'))
    document.body.appendChild(script)
  })
}

export async function openRazorpayCheckout({ payment, order, prefill, onSuccess, onDismiss }) {
  const Razorpay = await loadRazorpay()
  return new Promise((resolve, reject) => {
    const checkout = new Razorpay({
      key: payment.keyId,
      amount: payment.amountPaise,
      currency: payment.currency || 'INR',
      order_id: payment.orderId,
      name: 'Tamim Seeds',
      description: order.orderNumber,
      prefill: prefill || {},
      handler: async (response) => {
        try {
          const result = await onSuccess(response)
          resolve(result)
        } catch (err) {
          reject(err)
        }
      },
      modal: {
        ondismiss: () => {
          onDismiss?.()
          resolve(null)
        },
      },
    })
    checkout.on('payment.failed', (event) => {
      reject(new Error(event?.error?.description || 'Payment failed'))
    })
    checkout.open()
  })
}
