import { Router } from 'express'
import { z } from 'zod'
import { asyncHandler, ok, okList, AppError } from '../../utils/api.js'
import { validate } from '../../middleware/validate.js'
import { optionalAuth, requireAuth, requireAdmin } from '../../middleware/auth.js'
import { Serviceability } from './serviceability.model.js'
import { Shipment } from './shipment.model.js'
import { Order } from '../orders/order.model.js'
import { Payment } from '../payments/payment.model.js'
import {
  lookupServiceability,
  getProvider,
  normalizeShipmentStatus,
  serializeShipment,
  serializeServiceability,
} from './shipping.service.js'
import { canTransition } from '../../config/constants.js'
import { restockUnits } from '../inventory/inventory.service.js'
import { env } from '../../config/env.js'
import crypto from 'crypto'

export const shippingRouter = Router()
export const adminShippingRouter = Router()
export const shippingWebhookRouter = Router()

shippingRouter.get(
  '/serviceability/:pincode',
  asyncHandler(async (req, res) => {
    ok(res, await lookupServiceability(req.params.pincode))
  }),
)

const importRow = z.object({
  pincode: z.string().regex(/^\d{6}$/),
  serviceable: z.boolean().optional().default(true),
  codAvailable: z.boolean().optional().default(true),
  zone: z.enum(['local', 'metro', 'regional', 'rest', 'ne_jk']).optional().default('rest'),
  etdDays: z.number().int().min(1).max(30).optional().default(5),
  city: z.string().optional(),
  state: z.string().optional(),
})

adminShippingRouter.use(requireAuth, requireAdmin)

adminShippingRouter.get(
  '/serviceability',
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page || 1)
    const limit = Math.min(Number(req.query.limit || 50), 200)
    const filter = {}
    if (req.query.q) filter.pincode = new RegExp(String(req.query.q).replace(/\D/g, '').slice(0, 6))
    if (req.query.serviceable === '0') filter.serviceable = false
    if (req.query.serviceable === '1') filter.serviceable = true
    const total = await Serviceability.countDocuments(filter)
    const rows = await Serviceability.find(filter)
      .sort({ pincode: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
    okList(res, rows.map(serializeServiceability), {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    })
  }),
)

adminShippingRouter.post(
  '/serviceability',
  validate(importRow),
  asyncHandler(async (req, res) => {
    const doc = await Serviceability.findOneAndUpdate(
      { pincode: req.body.pincode },
      req.body,
      { upsert: true, new: true, setDefaultsOnInsert: true },
    )
    ok(res, serializeServiceability(doc), 201)
  }),
)

adminShippingRouter.post(
  '/serviceability/import',
  validate(
    z.object({
      csv: z.string().min(10).max(500_000).optional(),
      rows: z.array(importRow).max(5000).optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const rows = req.body.rows?.length ? req.body.rows : parseCsv(req.body.csv || '')
    if (!rows.length) throw new AppError('No pincode rows to import', 400, 'VALIDATION_ERROR')
    let upserted = 0
    for (const row of rows) {
      await Serviceability.updateOne({ pincode: row.pincode }, { $set: row }, { upsert: true })
      upserted += 1
    }
    ok(res, { upserted })
  }),
)

function parseCsv(csv) {
  const lines = String(csv)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  const out = []
  for (const line of lines) {
    if (/^pincode/i.test(line)) continue
    const [pincode, serviceable, codAvailable, zone, etdDays, city, state] = line.split(',').map((c) => c.trim())
    if (!/^\d{6}$/.test(pincode)) continue
    out.push({
      pincode,
      serviceable: serviceable !== '0' && serviceable !== 'false',
      codAvailable: codAvailable !== '0' && codAvailable !== 'false',
      zone: ['local', 'metro', 'regional', 'rest', 'ne_jk'].includes(zone) ? zone : 'rest',
      etdDays: Math.min(30, Math.max(1, Number(etdDays) || 5)),
      city: city || undefined,
      state: state || undefined,
    })
  }
  return out
}

function timingSafeEqual(a, b) {
  const bufA = Buffer.from(a || '', 'utf8')
  const bufB = Buffer.from(b || '', 'utf8')
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

shippingWebhookRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const secret = env.SHIPPING_WEBHOOK_SECRET
    if (!secret) throw new AppError('Shipping webhook not configured', 503, 'WEBHOOK_NOT_CONFIGURED')
    const provided = req.get('x-shipping-secret') || req.get('x-webhook-secret') || ''
    if (!timingSafeEqual(provided, secret)) {
      throw new AppError('Invalid shipping webhook signature', 400, 'WEBHOOK_INVALID')
    }

    const parsed = getProvider().parseWebhook(req.body || {})
    const status = normalizeShipmentStatus(parsed.status)
    if (!parsed.awb || !status) {
      throw new AppError('Webhook is missing awb or status', 400, 'VALIDATION_ERROR')
    }

    const shipment = await Shipment.findOne({ awb: parsed.awb })
    if (!shipment) throw new AppError('Shipment not found', 404, 'NOT_FOUND')

    shipment.status = status
    shipment.events.push({ status, at: new Date(), note: parsed.note, raw: parsed.raw })
    await shipment.save()

    const order = await Order.findById(shipment.orderId)
    if (order) await applyShipmentStatusToOrder(order, status)

    ok(res, { received: true, shipment: serializeShipment(shipment) })
  }),
)

const SHIPMENT_ORDER_STATUS = {
  picked_up: 'shipped',
  in_transit: 'shipped',
  out_for_delivery: 'out_for_delivery',
  delivered: 'delivered',
  ndr: 'delivery_failed',
  rto_initiated: 'rto',
  rto_delivered: 'returned',
}

export async function applyShipmentStatusToOrder(order, shipmentStatus) {
  const next = SHIPMENT_ORDER_STATUS[shipmentStatus]
  if (!next || order.status === next) return order
  if (!canTransition(order.status, next)) return order

  if ((next === 'rto' || next === 'returned') && !order.restockedAt) {
    for (const item of order.items) {
      await restockUnits({
        variantId: item.variantId,
        quantity: item.quantity,
        orderId: order._id,
        reason: next === 'rto' ? 'rto_restock' : 'return_restock',
      })
    }
    order.restockedAt = new Date()
  }

  if (next === 'shipped' && !order.shippedAt) order.shippedAt = new Date()
  if (next === 'delivered' && !order.deliveredAt) {
    order.deliveredAt = new Date()
    const payment = await Payment.findOne({ orderId: order._id })
    if (payment?.provider === 'cod' && payment.status === 'created') {
      payment.status = 'captured'
      await payment.save()
    }
  }

  order.status = next
  order.statusHistory.push({ status: next, at: new Date(), note: `shipment:${shipmentStatus}` })
  await order.save()
  return order
}

shippingRouter.get(
  '/track/:awb',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const shipment = await Shipment.findOne({ awb: req.params.awb })
    if (!shipment) throw new AppError('Shipment not found', 404, 'NOT_FOUND')
    ok(res, serializeShipment(shipment))
  }),
)
