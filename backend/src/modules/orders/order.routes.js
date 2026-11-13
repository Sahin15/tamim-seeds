import mongoose from 'mongoose'
import crypto from 'crypto'
import { Router } from 'express'
import { z } from 'zod'
import { env } from '../../config/env.js'
import {
  canTransition,
  DISPATCHED_STATUSES,
  ORDER_TRANSITIONS,
  PAID_STATUSES,
  ROLES,
} from '../../config/constants.js'
import { checkoutAddress } from '../addresses/address.schema.js'
import { idempotency } from '../../middleware/idempotency.js'
import {
  createProviderOrder,
  fetchProviderPayments,
  isPaymentMock,
  refundProviderPayment,
} from '../payments/razorpay.service.js'
import { Order } from './order.model.js'
import { nextOrderNumber } from './counter.model.js'
import { Payment } from '../payments/payment.model.js'
import { WebhookEvent } from '../payments/webhookEvent.model.js'
import { Address } from '../addresses/address.model.js'
import { Cart } from '../cart/cart.model.js'
import { getOrCreateCart, enrichCart } from '../cart/cart.routes.js'
import {
  commitStock,
  releaseOrderLines,
  reserveOrderLines,
  restockUnits,
} from '../inventory/inventory.service.js'
import {
  createShipmentForOrder,
  serializeShipment,
} from '../shipping/shipping.service.js'
import { Shipment } from '../shipping/shipment.model.js'
import { Coupon } from '../coupons/coupon.model.js'
import { Notification } from '../notifications/notification.model.js'
import { User } from '../users/user.model.js'
import { issueRefresh } from '../auth/auth.routes.js'
import { asyncHandler, ok, okList, AppError } from '../../utils/api.js'
import { validate } from '../../middleware/validate.js'
import { optionalAuth, requireAuth, requireAdmin, signAccessToken } from '../../middleware/auth.js'

async function finalizePaidOrder(orderId, paymentMeta = {}) {
  const session = await mongoose.startSession()
  session.startTransaction()
  try {
    const order = await Order.findById(orderId).session(session)
    if (!order) throw new AppError('Order not found', 404, 'NOT_FOUND')
    if (order.status !== 'pending_payment') {
      // Already captured (or cancelled) — never replay the stock and coupon side effects.
      await session.abortTransaction()
      return order
    }

    const payment = await Payment.findOne({ orderId: order._id }).session(session)
    if (!payment) throw new AppError('Payment missing', 400, 'PAYMENT_INVALID')

    payment.status = 'captured'
    if (paymentMeta.razorpayPaymentId) payment.razorpayPaymentId = paymentMeta.razorpayPaymentId
    if (paymentMeta.razorpaySignature) payment.razorpaySignature = paymentMeta.razorpaySignature
    await payment.save({ session })

    for (const item of order.items) {
      await commitStock({
        variantId: item.variantId,
        quantity: item.quantity,
        orderId: order._id,
        session,
      })
    }

    if (order.pricing.couponCode) {
      await Coupon.updateOne(
        { code: order.pricing.couponCode },
        { $inc: { usedCount: 1 } },
      ).session(session)
    }

    order.status = 'paid'
    order.paidAt = new Date()
    order.stockCommittedAt = new Date()
    pushHistory(order, 'paid', { note: 'payment captured' })
    await order.save({ session })

    if (order.userId) {
      await Cart.updateOne({ userId: order.userId }, { items: [], couponCode: null }).session(session)
      await Notification.create(
        [
          {
            userId: order.userId,
            channel: 'in_app',
            template: 'order_paid',
            title: 'Payment received',
            body: `Order ${order.orderNumber} is confirmed.`,
            data: { orderId: order._id.toString() },
            status: 'sent',
          },
        ],
        { session },
      )
    }

    await session.commitTransaction()
    return order
  } catch (err) {
    await session.abortTransaction()
    throw err
  } finally {
    session.endSession()
  }
}

export const ordersRouter = Router()

const placeOrderSchema = z
  .object({
    addressId: z.string().min(1).optional(),
    address: checkoutAddress.optional(),
    guestEmail: z.string().email().optional(),
    guestPhone: z.string().min(10).max(15).optional(),
    notes: z.string().optional(),
    items: z
      .array(z.object({ variantId: z.string(), quantity: z.number().int().positive() }))
      .optional(),
    couponCode: z.string().optional(),
    paymentMethod: z.enum(['prepaid', 'cod']).optional(),
  })
  .superRefine((body, ctx) => {
    if (!body.addressId && !body.address) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Address is required', path: ['address'] })
    }
  })

function paymentPayload(order, payment) {
  const method = payment?.provider === 'cod' || order.paymentMethod === 'cod' ? 'cod' : 'prepaid'
  return {
    mock: Boolean(payment?.mock ?? isPaymentMock()),
    method,
    keyId: env.RAZORPAY_KEY_ID || 'mock_key',
    orderId: payment?.razorpayOrderId,
    amountPaise: order.pricing.totalPaise,
    currency: 'INR',
    status: payment?.status,
  }
}

ordersRouter.post(
  '/',
  optionalAuth,
  idempotency(),
  validate(placeOrderSchema),
  asyncHandler(async (req, res) => {
    const isGuest = !req.user
    if (isGuest && (!req.body.guestEmail || !req.body.guestPhone || !req.body.address)) {
      throw new AppError('Guest checkout needs email, phone and address', 400, 'VALIDATION_ERROR')
    }

    let address = req.body.address
    if (req.body.addressId) {
      if (!req.user) throw new AppError('Sign in to use a saved address', 401, 'UNAUTHORIZED')
      address = await Address.findOne({ _id: req.body.addressId, userId: req.user._id })
      if (!address) throw new AppError('Address not found', 404, 'NOT_FOUND')
    }

    const paymentMethod = req.body.paymentMethod === 'cod' ? 'cod' : 'prepaid'
    const cart = await getOrCreateCart(req, res)
    if (req.body.items?.length) {
      cart.items = req.body.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity }))
    }
    if (req.body.couponCode) cart.couponCode = req.body.couponCode.toUpperCase()
    await cart.save()

    const enriched = await enrichCart(cart, req.user?._id, {
      pincode: address.pincode,
      paymentMethod,
    })
    if (!enriched.items.length) throw new AppError('Cart is empty', 400, 'VALIDATION_ERROR')
    if (enriched.shipping?.error) {
      throw new AppError(
        enriched.shipping.error,
        422,
        enriched.shipping.serviceability && !enriched.shipping.serviceability.serviceable
          ? 'PIN_UNSERVICEABLE'
          : 'COD_UNAVAILABLE',
      )
    }

    const initialStatus = paymentMethod === 'cod' ? 'confirmed' : 'pending_payment'
    const orderNumber = await nextOrderNumber()
    const orderId = new mongoose.Types.ObjectId()
    let reserved = false
    let order
    try {
      await reserveOrderLines(enriched.items, orderId)
      reserved = true
      order = await Order.create({
        _id: orderId,
        orderNumber,
        userId: req.user?._id,
        isGuest,
        guestEmail: isGuest ? req.body.guestEmail.toLowerCase() : undefined,
        guestPhone: isGuest ? req.body.guestPhone : undefined,
        status: initialStatus,
        paymentMethod,
        shippingMeta: {
          zone: enriched.shipping?.serviceability?.zone,
          etdDays: enriched.shipping?.serviceability?.etdDays,
          pincode: address.pincode,
        },
        items: enriched.items.map((l) => ({
          productId: l.productId,
          variantId: l.variantId,
          name: l.name,
          slug: l.slug,
          sku: l.sku || '',
          packLabel: l.packLabel,
          imageUrl: l.imageUrl,
          quantity: l.quantity,
          unitPricePaise: l.pricePaise,
          lineTotalPaise: l.lineTotalPaise,
        })),
        shippingAddress: {
          fullName: address.fullName,
          phone: address.phone,
          line1: address.line1,
          line2: address.line2,
          city: address.city,
          state: address.state,
          pincode: address.pincode,
          country: address.country || 'India',
        },
        pricing: enriched.pricing,
        notes: req.body.notes,
        statusHistory: [{ status: initialStatus, at: new Date() }],
      })

      if (paymentMethod === 'cod') {
        await Payment.create({
          orderId: order._id,
          userId: req.user?._id,
          guestEmail: order.guestEmail,
          amountPaise: order.pricing.totalPaise,
          status: 'created',
          mock: true,
          provider: 'cod',
        })
      } else {
        const providerOrder = await createProviderOrder({
          amountPaise: order.pricing.totalPaise,
          receipt: order.orderNumber,
          notes: { orderId: order._id.toString() },
        })

        await Payment.create({
          orderId: order._id,
          userId: req.user?._id,
          guestEmail: order.guestEmail,
          amountPaise: order.pricing.totalPaise,
          razorpayOrderId: providerOrder.id,
          status: 'created',
          mock: providerOrder.mock,
          provider: providerOrder.mock ? 'mock' : 'razorpay',
        })
      }

      const payment = await Payment.findOne({ orderId: order._id })
      ok(
        res,
        {
          order: serializeOrder(order),
          payment: paymentPayload(order, payment),
        },
        201,
      )
    } catch (err) {
      if (reserved) {
        await releaseOrderLines({ _id: orderId, items: enriched.items }, 'reserve_rollback')
      }
      await Order.deleteOne({ _id: orderId })
      await Payment.deleteOne({ orderId })
      throw err
    }
  }),
)

ordersRouter.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page || 1)
    const limit = Math.min(Number(req.query.limit || 20), 50)
    const filter = { userId: req.user._id }
    if (req.query.status) filter.status = req.query.status
    const total = await Order.countDocuments(filter)
    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
    okList(res, orders.map(serializeOrder), {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    })
  }),
)

function orderOwnedBy(req, order) {
  if (req.user && order.userId && order.userId.toString() === req.user._id.toString()) return true
  const guestEmail = String(req.body?.guestEmail || req.query?.guestEmail || '').toLowerCase()
  if (order.isGuest && order.guestEmail && guestEmail && guestEmail === order.guestEmail) return true
  return false
}

ordersRouter.get(
  '/:id',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id)
    if (!order || !orderOwnedBy(req, order)) throw new AppError('Not found', 404, 'NOT_FOUND')
    const payment = await Payment.findOne({ orderId: order._id })
    ok(res, {
      ...serializeOrder(order),
      payment: order.status === 'pending_payment' ? paymentPayload(order, payment) : undefined,
    })
  }),
)

ordersRouter.post(
  '/:id/cancel',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id)
    if (!order || !orderOwnedBy(req, order)) throw new AppError('Not found', 404, 'NOT_FOUND')
    if (
      order.status !== 'pending_payment' &&
      !(order.paymentMethod === 'cod' && order.status === 'confirmed' && !order.stockCommittedAt)
    ) {
      throw new AppError('Cannot cancel this order', 422, 'ORDER_STATE')
    }
    order.status = 'cancelled'
    order.cancelledAt = new Date()
    order.cancelReason = 'Cancelled by customer'
    pushHistory(order, 'cancelled', {
      note: 'Cancelled by customer',
      actorId: req.user?._id,
    })
    await order.save()
    await releaseOrderLines(order, 'cancel_release')
    if (order.userId) {
      await notify(order, 'order_cancelled', 'Order cancelled', `Order ${order.orderNumber} was cancelled.`)
    }
    ok(res, serializeOrder(order))
  }),
)

ordersRouter.post(
  '/:id/claim',
  validate(
    z.object({
      guestEmail: z.string().email(),
      password: z.string().min(8).max(72),
      name: z.string().min(2).max(80).optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id)
    if (!order || !order.isGuest || order.guestEmail !== req.body.guestEmail.toLowerCase()) {
      throw new AppError('Order not found', 404, 'NOT_FOUND')
    }
    const email = order.guestEmail
    const exists = await User.findOne({ email })
    if (exists) throw new AppError('An account already exists for this email. Please log in.', 409, 'CONFLICT')
    const user = await User.create({
      name: req.body.name || order.shippingAddress.fullName,
      email,
      phone: order.guestPhone || order.shippingAddress.phone,
      passwordHash: await User.hashPassword(req.body.password),
      role: ROLES.CUSTOMER,
    })
    order.userId = user._id
    order.isGuest = false
    await order.save()
    await Payment.updateOne({ orderId: order._id }, { userId: user._id })
    const accessToken = signAccessToken(user)
    await issueRefresh(user._id, res)
    ok(res, { user: user.toSafeJSON(), accessToken, order: serializeOrder(order) }, 201)
  }),
)

export const trackRouter = Router()
trackRouter.post(
  '/',
  validate(
    z.object({
      orderNumber: z.string().min(3),
      phone: z.string().min(10).optional(),
      email: z.string().email().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    if (!req.body.phone && !req.body.email) {
      throw new AppError('Phone or email required', 400, 'VALIDATION_ERROR')
    }
    const order = await Order.findOne({ orderNumber: req.body.orderNumber.toUpperCase() })
    if (!order) throw new AppError('Order not found', 404, 'NOT_FOUND')

    const user = await User.findById(order.userId)
    // Compare the last 10 digits exactly; a substring match let a short or
    // partial number unlock somebody else's order.
    const digitsOnly = (value) => String(value || '').replace(/\D/g, '').slice(-10)
    const inputPhone = digitsOnly(req.body.phone)
    const orderPhone = digitsOnly(order.shippingAddress?.phone)
    const phoneOk = inputPhone.length === 10 && inputPhone === orderPhone
    const orderEmail = (user?.email || order.guestEmail || '').toLowerCase()
    const emailOk =
      Boolean(req.body.email) && Boolean(orderEmail) && orderEmail === req.body.email.trim().toLowerCase()
    if (!phoneOk && !emailOk) throw new AppError('Order not found', 404, 'NOT_FOUND')

    ok(res, serializeOrder(order))
  }),
)

export const paymentsRouter = Router()

paymentsRouter.post(
  '/verify',
  optionalAuth,
  validate(
    z.object({
      orderId: z.string().min(1),
      razorpayOrderId: z.string().optional(),
      razorpayPaymentId: z.string().optional(),
      razorpaySignature: z.string().optional(),
      guestEmail: z.string().email().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.body.orderId)
    if (!order) throw new AppError('Order not found', 404, 'NOT_FOUND')
    const payment = await Payment.findOne({ orderId: order._id })
    if (!payment) throw new AppError('Payment not found', 404, 'NOT_FOUND')

    if (payment.mock || env.PAYMENT_MOCK) {
      if (!orderOwnedBy(req, order)) throw new AppError('Order not found', 404, 'NOT_FOUND')
      const updated = await finalizePaidOrder(order._id, {
        razorpayPaymentId: req.body.razorpayPaymentId || `mock_pay_${Date.now()}`,
        razorpaySignature: 'mock',
      })
      return ok(res, serializeOrder(updated))
    }

    const payload = `${req.body.razorpayOrderId}|${req.body.razorpayPaymentId}`
    const expected = crypto
      .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
      .update(payload)
      .digest('hex')
    if (expected !== req.body.razorpaySignature) {
      throw new AppError('Invalid payment signature', 400, 'PAYMENT_INVALID')
    }
    const updated = await finalizePaidOrder(order._id, req.body)
    ok(res, serializeOrder(updated))
  }),
)

function timingSafeEqual(a, b) {
  const bufA = Buffer.from(a || '', 'utf8')
  const bufB = Buffer.from(b || '', 'utf8')
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

/**
 * Mounted with express.raw() in app.js — req.body is a Buffer here because the
 * HMAC must be computed over the exact bytes Razorpay signed.
 */
paymentsRouter.post(
  '/webhook',
  asyncHandler(async (req, res) => {
    if (!env.RAZORPAY_WEBHOOK_SECRET) {
      throw new AppError('Webhook not configured', 503, 'WEBHOOK_NOT_CONFIGURED')
    }

    const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body || {}))
    const signature = req.get('x-razorpay-signature')
    const expected = crypto
      .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
      .update(raw)
      .digest('hex')

    if (!signature || !timingSafeEqual(expected, signature)) {
      throw new AppError('Invalid webhook signature', 400, 'WEBHOOK_INVALID')
    }

    let payload
    try {
      payload = JSON.parse(raw.toString('utf8'))
    } catch {
      throw new AppError('Invalid webhook payload', 400, 'WEBHOOK_INVALID')
    }

    const eventId = req.get('x-razorpay-event-id') || payload?.id
    if (eventId) {
      try {
        await WebhookEvent.create({ eventId, event: payload?.event })
      } catch (err) {
        // Duplicate event id — already processed, acknowledge without replaying.
        if (err.code === 11000) return ok(res, { received: true, duplicate: true })
        throw err
      }
    }

    const paymentEntity = payload?.payload?.payment?.entity
    if (payload?.event === 'payment.captured' && paymentEntity?.order_id) {
      const payment = await Payment.findOne({ razorpayOrderId: paymentEntity.order_id })
      if (payment) {
        await finalizePaidOrder(payment.orderId, {
          razorpayPaymentId: paymentEntity.id,
          razorpaySignature: 'webhook',
        })
      }
    }

    if (payload?.event === 'payment.failed' && paymentEntity?.order_id) {
      await Payment.updateOne(
        { razorpayOrderId: paymentEntity.order_id },
        { status: 'failed', failureReason: paymentEntity.error_description || 'Payment failed' },
      )
    }

    ok(res, { received: true })
  }),
)

export const adminOrdersRouter = Router()
adminOrdersRouter.use(requireAuth, requireAdmin)

adminOrdersRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page || 1)
    const limit = Math.min(Number(req.query.limit || 20), 50)
    const filter = {}
    if (req.query.status) filter.status = req.query.status
    if (req.query.q) {
      filter.orderNumber = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    }
    const total = await Order.countDocuments(filter)
    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
    okList(res, orders.map(serializeOrder), { page, limit, total, totalPages: Math.ceil(total / limit) || 1 })
  }),
)

adminOrdersRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id).select('+adminNotes')
    if (!order) throw new AppError('Not found', 404, 'NOT_FOUND')
    const [payment, customer, shipment] = await Promise.all([
      Payment.findOne({ orderId: order._id }).lean(),
      order.userId ? User.findById(order.userId).select('name email phone').lean() : null,
      Shipment.findOne({ orderId: order._id }),
    ])
    ok(res, {
      ...serializeOrder(order, { admin: true }),
      adminNotes: order.adminNotes || '',
      allowedTransitions: ORDER_TRANSITIONS[order.status] || [],
      shipment: serializeShipment(shipment),
      customer: customer
        ? {
            id: customer._id.toString(),
            name: customer.name,
            email: customer.email,
            phone: customer.phone,
          }
        : {
            name: order.shippingAddress?.fullName,
            email: order.guestEmail,
            phone: order.guestPhone || order.shippingAddress?.phone,
            guest: true,
          },
      payment: payment
        ? {
            status: payment.status,
            amountPaise: payment.amountPaise,
            provider: payment.provider,
            mock: payment.mock,
            razorpayOrderId: payment.razorpayOrderId,
            razorpayPaymentId: payment.razorpayPaymentId,
            refunds: payment.refunds || [],
            refundedPaise: (payment.refunds || []).reduce((s, r) => s + (r.amountPaise || 0), 0),
          }
        : null,
    })
  }),
)

adminOrdersRouter.get(
  '/:id/transitions',
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id)
    if (!order) throw new AppError('Not found', 404, 'NOT_FOUND')
    ok(res, { status: order.status, allowed: ORDER_TRANSITIONS[order.status] || [] })
  }),
)

adminOrdersRouter.patch(
  '/:id/status',
  validate(
    z.object({
      status: z.enum([
        'confirmed',
        'packed',
        'shipped',
        'out_for_delivery',
        'delivered',
        'delivery_failed',
        'rto',
        'returned',
        'cancelled',
      ]),
      note: z.string().max(300).optional(),
      tracking: z
        .object({ carrier: z.string().optional(), awb: z.string().optional(), url: z.string().optional() })
        .optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id)
    if (!order) throw new AppError('Not found', 404, 'NOT_FOUND')

    const next = req.body.status
    if (order.status === next) throw new AppError('Order is already in this state', 422, 'ORDER_STATE')
    if (!canTransition(order.status, next)) {
      const allowed = ORDER_TRANSITIONS[order.status] || []
      throw new AppError(
        `Cannot move an order from ${order.status} to ${next}. Allowed: ${allowed.join(', ') || 'none'}`,
        422,
        'ORDER_STATE',
      )
    }

    // Cancelling after dispatch is a courier problem, not a status change.
    if (next === 'cancelled' && DISPATCHED_STATUSES.includes(order.status)) {
      throw new AppError('Cannot cancel a dispatched order — use RTO', 422, 'ORDER_STATE')
    }

    // Money already taken: refund it before the order leaves the fulfilment path.
    if (next === 'cancelled' && PAID_STATUSES.includes(order.status)) {
      const payment = await Payment.findOne({ orderId: order._id })
      const unpaidCod = payment?.provider === 'cod' && payment.status !== 'captured'
      const refunded = (payment?.refunds || []).reduce((s, r) => s + (r.amountPaise || 0), 0)
      if (!unpaidCod && refunded < order.pricing.totalPaise) {
        throw new AppError(
          'Refund this paid order before cancelling it',
          422,
          'REFUND_REQUIRED',
        )
      }
    }

    if (next === 'cancelled') {
      order.cancelledAt = new Date()
      order.cancelReason = req.body.note || 'Cancelled by admin'
      if (!order.stockCommittedAt) {
        await releaseOrderLines(order, 'cancel_release')
      }
    }

    if ((next === 'packed' || next === 'shipped') && !order.stockCommittedAt) {
      for (const item of order.items) {
        await commitStock({
          variantId: item.variantId,
          quantity: item.quantity,
          orderId: order._id,
        })
      }
      order.stockCommittedAt = new Date()
    }

    if (next === 'shipped') {
      const shipment = await createShipmentForOrder(order, req.body.tracking || {})
      order.tracking = {
        carrier: shipment.carrier,
        awb: shipment.awb,
        url: shipment.url,
      }
      order.shippedAt = new Date()
    }

    if (next === 'delivered') {
      order.deliveredAt = new Date()
      const payment = await Payment.findOne({ orderId: order._id })
      if (payment?.provider === 'cod' && payment.status === 'created') {
        payment.status = 'captured'
        await payment.save()
      }
    }

    // Goods coming back go straight onto the shelf; the refund is a separate call.
    if ((next === 'returned' || next === 'rto') && !order.restockedAt) {
      await restockOrder(order, next === 'rto' ? 'rto_restock' : 'return_restock')
    }

    order.status = next
    if (req.body.tracking) order.tracking = { ...order.tracking, ...req.body.tracking }
    if (next === 'shipped') order.shippedAt = new Date()
    if (next === 'delivered') order.deliveredAt = new Date()
    pushHistory(order, next, {
      note: req.body.note || `by ${req.user.email}`,
      actorId: req.user._id,
    })
    await order.save()
    const shipmentDoc = await Shipment.findOne({ orderId: order._id })
    ok(res, { ...serializeOrder(order, { admin: true }), shipment: serializeShipment(shipmentDoc) })
  }),
)

adminOrdersRouter.post(
  '/:id/refund',
  validate(
    z.object({
      amountPaise: z.number().int().positive().optional(),
      reason: z.string().max(300).optional(),
      restock: z.boolean().optional().default(true),
    }),
  ),
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id)
    if (!order) throw new AppError('Not found', 404, 'NOT_FOUND')
    // A refund is a money operation, so it is gated on payment having happened
    // rather than on the fulfilment transition table.
    if (!PAID_STATUSES.includes(order.status) && order.status !== 'partially_refunded') {
      throw new AppError('Order was never paid', 422, 'ORDER_STATE')
    }

    const payment = await Payment.findOne({ orderId: order._id })
    const alreadyRefunded = (payment?.refunds || []).reduce((s, r) => s + (r.amountPaise || 0), 0)
    const remaining = order.pricing.totalPaise - alreadyRefunded
    if (remaining <= 0) throw new AppError('Order already fully refunded', 422, 'ORDER_STATE')

    const amount = req.body.amountPaise || remaining
    if (amount > remaining) {
      throw new AppError(
        `Refund exceeds remaining refundable amount (${Math.round(remaining / 100)})`,
        422,
        'REFUND_EXCEEDS_TOTAL',
      )
    }

    const refundedTotal = alreadyRefunded + amount
    const isFull = refundedTotal >= order.pricing.totalPaise
    const reason = req.body.reason || `Refunded ₹${Math.round(amount / 100)} by ${req.user.email}`

    let refundId = `rfnd_${Date.now()}`
    if (payment?.razorpayPaymentId) {
      const providerRefund = await refundProviderPayment({
        razorpayPaymentId: payment.razorpayPaymentId,
        amountPaise: amount,
      })
      refundId = providerRefund.id
    }

    if (payment) {
      payment.status = isFull ? 'refunded' : 'partially_refunded'
      payment.refunds.push({
        refundId,
        amountPaise: amount,
        at: new Date(),
        status: 'processed',
        reason,
        actorId: req.user._id,
      })
      await payment.save()
    }

    // Restock once, and only on a full refund unless the operator asks otherwise.
    const wantRestock = req.body.restock !== false && isFull
    if (wantRestock && !order.restockedAt) {
      await restockOrder(order, 'refund_restock')
    }

    if (isFull && order.pricing.couponCode) {
      await Coupon.updateOne(
        { code: order.pricing.couponCode, usedCount: { $gt: 0 } },
        { $inc: { usedCount: -1 } },
      )
    }

    order.status = isFull ? 'refunded' : 'partially_refunded'
    pushHistory(order, order.status, { note: reason, actorId: req.user._id })
    await order.save()
    ok(res, serializeOrder(order, { admin: true }))
  }),
)

function pushHistory(order, status, { note, actorId } = {}) {
  order.statusHistory.push({
    status,
    at: new Date(),
    note: note || undefined,
    actorId: actorId || undefined,
  })
}

async function restockOrder(order, reason) {
  for (const item of order.items) {
    await restockUnits({
      variantId: item.variantId,
      quantity: item.quantity,
      orderId: order._id,
      reason,
    })
  }
  order.restockedAt = new Date()
}

async function notify(order, template, title, body) {
  await Notification.create({
    userId: order.userId,
    channel: 'in_app',
    template,
    title,
    body,
    data: { orderId: order._id.toString() },
    status: 'sent',
  })
}

function serializeOrder(order, { admin = false } = {}) {
  const o = order.toObject ? order.toObject() : order
  return {
    id: o._id.toString(),
    orderNumber: o.orderNumber,
    status: o.status,
    items: o.items,
    itemCount: (o.items || []).reduce((n, i) => n + (i.quantity || 0), 0),
    shippingAddress: o.shippingAddress,
    pricing: o.pricing,
    notes: o.notes,
    tracking: o.tracking,
    statusHistory: o.statusHistory,
    placedAt: o.placedAt,
    paidAt: o.paidAt,
    shippedAt: o.shippedAt,
    deliveredAt: o.deliveredAt,
    cancelledAt: o.cancelledAt,
    cancelReason: o.cancelReason,
    createdAt: o.createdAt,
    isGuest: Boolean(o.isGuest),
    guestEmail: o.guestEmail,
    paymentMethod: o.paymentMethod || 'prepaid',
    shippingMeta: o.shippingMeta,
    restockedAt: admin ? o.restockedAt : undefined,
    userId: admin ? o.userId?.toString?.() || o.userId : undefined,
  }
}

export async function reconcilePendingPayments() {
  const cutoff = new Date(Date.now() - 3 * 60 * 1000)
  const pending = await Order.find({
    status: 'pending_payment',
    createdAt: { $lt: cutoff },
  }).limit(50)
  let captured = 0
  for (const order of pending) {
    const payment = await Payment.findOne({ orderId: order._id })
    if (!payment?.razorpayOrderId || payment.mock) continue
    try {
      const items = await fetchProviderPayments(payment.razorpayOrderId)
      const paid = items.find((p) => p.status === 'captured' || p.status === 'authorized')
      if (!paid) continue
      await finalizePaidOrder(order._id, {
        razorpayPaymentId: paid.id,
        razorpaySignature: 'reconciliation',
      })
      captured += 1
    } catch (err) {
      console.error(`Reconcile failed for ${order.orderNumber}`, err.message)
    }
  }
  return captured
}

export { finalizePaidOrder }
