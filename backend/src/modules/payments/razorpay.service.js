import Razorpay from 'razorpay'
import { env } from '../../config/env.js'
import { AppError } from '../../utils/api.js'

let client

export function isPaymentMock() {
  return Boolean(env.PAYMENT_MOCK)
}

export function getRazorpay() {
  if (isPaymentMock()) return null
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    throw new AppError('Razorpay is not configured', 503, 'PAYMENT_NOT_CONFIGURED')
  }
  if (!client) {
    client = new Razorpay({
      key_id: env.RAZORPAY_KEY_ID,
      key_secret: env.RAZORPAY_KEY_SECRET,
    })
  }
  return client
}

export async function createProviderOrder({ amountPaise, receipt, notes }) {
  if (isPaymentMock()) {
    return {
      id: `mock_order_${receipt}`,
      amount: amountPaise,
      currency: 'INR',
      mock: true,
    }
  }
  const order = await getRazorpay().orders.create({
    amount: amountPaise,
    currency: 'INR',
    receipt: String(receipt).slice(0, 40),
    notes: notes || {},
  })
  return {
    id: order.id,
    amount: order.amount,
    currency: order.currency || 'INR',
    mock: false,
  }
}

export async function fetchProviderPayments(razorpayOrderId) {
  if (isPaymentMock() || !razorpayOrderId || String(razorpayOrderId).startsWith('mock_')) {
    return []
  }
  const result = await getRazorpay().orders.fetchPayments(razorpayOrderId)
  return result?.items || []
}

export async function refundProviderPayment({ razorpayPaymentId, amountPaise }) {
  if (isPaymentMock() || !razorpayPaymentId) {
    return { id: `rfnd_mock_${Date.now()}`, mock: true }
  }
  const refund = await getRazorpay().payments.refund(razorpayPaymentId, {
    amount: amountPaise,
  })
  return { id: refund.id, mock: false }
}
