import { StoreSettings } from '../settings/settings.model.js'
import { Serviceability } from './serviceability.model.js'
import { Shipment } from './shipment.model.js'
import { manualProvider } from './providers/manual.provider.js'
import { courierProvider } from './providers/courier.provider.js'
import { env } from '../../config/env.js'
import { AppError } from '../../utils/api.js'

const DEFAULT_RATE_CARD = {
  local: [
    { maxGrams: 250, paise: 3900 },
    { maxGrams: 1000, paise: 5900 },
    { maxGrams: 999999, paise: 9900 },
  ],
  metro: [
    { maxGrams: 250, paise: 4900 },
    { maxGrams: 1000, paise: 7900 },
    { maxGrams: 999999, paise: 12900 },
  ],
  regional: [
    { maxGrams: 250, paise: 5900 },
    { maxGrams: 1000, paise: 9900 },
    { maxGrams: 999999, paise: 14900 },
  ],
  rest: [
    { maxGrams: 250, paise: 7900 },
    { maxGrams: 1000, paise: 12900 },
    { maxGrams: 999999, paise: 18900 },
  ],
  ne_jk: [
    { maxGrams: 250, paise: 9900 },
    { maxGrams: 1000, paise: 15900 },
    { maxGrams: 999999, paise: 24900 },
  ],
}

export function getProvider() {
  return env.SHIPPING_PROVIDER === 'courier' ? courierProvider : manualProvider
}

export function serializeServiceability(row) {
  if (!row) return null
  return {
    pincode: row.pincode,
    serviceable: Boolean(row.serviceable),
    codAvailable: Boolean(row.codAvailable),
    zone: row.zone,
    etdDays: row.etdDays,
    city: row.city || undefined,
    state: row.state || undefined,
    etdLabel: row.serviceable ? `Delivery in ${row.etdDays}–${row.etdDays + 2} days` : undefined,
  }
}

export async function lookupServiceability(pincode) {
  const pin = String(pincode || '').replace(/\D/g, '').slice(0, 6)
  if (!/^\d{6}$/.test(pin)) {
    throw new AppError('PIN must be 6 digits', 400, 'VALIDATION_ERROR')
  }

  const existing = await Serviceability.findOne({ pincode: pin })
  if (existing) return serializeServiceability(existing)

  const settings = (await StoreSettings.findOne({ key: 'default' })) || {}
  const shipping = settings.shipping || {}
  if (shipping.unknownPolicy === 'deny') {
    return serializeServiceability({
      pincode: pin,
      serviceable: false,
      codAvailable: false,
      zone: 'rest',
      etdDays: shipping.unknownEtdDays || 7,
    })
  }

  return serializeServiceability({
    pincode: pin,
    serviceable: true,
    codAvailable: Boolean(shipping.unknownCod),
    zone: shipping.unknownZone || 'rest',
    etdDays: shipping.unknownEtdDays || 7,
  })
}

function slabPaise(card, zone, grams) {
  const rows = (card && card[zone]) || DEFAULT_RATE_CARD[zone] || DEFAULT_RATE_CARD.rest
  const weight = Math.max(1, grams || 50)
  const hit = rows.find((s) => weight <= s.maxGrams) || rows[rows.length - 1]
  return hit?.paise ?? 7900
}

export function inferLineWeightGrams(variant, quantity = 1) {
  const unit = variant.weightGrams || (
    variant.packUnit === 'g' ? variant.packQty :
    variant.packUnit === 'kg' ? variant.packQty * 1000 :
    50
  )
  return Math.max(1, Number(unit) || 50) * quantity
}

export async function quoteShipping({ pincode, weightGrams = 0, subtotalPaise = 0, cod = false }) {
  const settings = (await StoreSettings.findOne({ key: 'default' })) || {}
  const shipping = settings.shipping || { freeAbovePaise: 150000, defaultPaise: 7900 }
  const serviceability = pincode ? await lookupServiceability(pincode) : null

  if (serviceability && !serviceability.serviceable) {
    return {
      serviceability,
      shippingPaise: 0,
      codFeePaise: 0,
      codEligible: false,
      error: `We do not deliver to PIN ${serviceability.pincode}`,
    }
  }

  const zone = serviceability?.zone || 'rest'
  let shippingPaise = pincode
    ? slabPaise(shipping.rateCard, zone, weightGrams)
    : shipping.defaultPaise ?? 7900

  if (subtotalPaise >= (shipping.freeAbovePaise ?? 150000) || subtotalPaise === 0) {
    shippingPaise = 0
  }

  const codEnabled = shipping.codEnabled !== false
  const cap = shipping.codMaxPaise ?? 500000
  const codEligible = Boolean(
    codEnabled &&
      serviceability?.codAvailable &&
      subtotalPaise > 0 &&
      subtotalPaise <= cap,
  )

  let codFeePaise = 0
  if (cod) {
    if (!codEligible) {
      return {
        serviceability,
        shippingPaise,
        codFeePaise: 0,
        codEligible: false,
        error: serviceability && !serviceability.codAvailable
          ? `COD is not available for PIN ${serviceability.pincode}`
          : `COD is only available on orders up to ₹${Math.round(cap / 100)}`,
      }
    }
    const flat = shipping.codFeePaise ?? 4000
    const bps = shipping.codFeeBps || 0
    codFeePaise = Math.max(flat, Math.floor((subtotalPaise * bps) / 10000))
  }

  return {
    serviceability,
    shippingPaise,
    codFeePaise,
    codEligible,
    error: null,
  }
}

export async function createShipmentForOrder(order, extras = {}) {
  const existing = await Shipment.findOne({ orderId: order._id })
  if (existing) {
    if (extras.awb || extras.carrier || extras.url) {
      if (extras.carrier) existing.carrier = extras.carrier
      if (extras.awb) existing.awb = extras.awb
      if (extras.url) existing.url = extras.url
      await existing.save()
    }
    return existing
  }

  const created = await getProvider().createShipment(order, extras)
  const shipment = await Shipment.create({
    orderId: order._id,
    provider: created.provider,
    status: created.status || 'created',
    carrier: created.carrier,
    awb: created.awb,
    url: created.url,
    labelUrl: created.labelUrl,
    weightGrams: extras.weightGrams || 0,
    events: [{ status: created.status || 'created', at: new Date(), note: 'Shipment created' }],
  })
  return shipment
}

const EVENT_TO_SHIPMENT = {
  created: 'created',
  booked: 'created',
  picked_up: 'picked_up',
  pickup: 'picked_up',
  in_transit: 'in_transit',
  shipped: 'in_transit',
  out_for_delivery: 'out_for_delivery',
  ofd: 'out_for_delivery',
  delivered: 'delivered',
  ndr: 'ndr',
  failed: 'ndr',
  delivery_failed: 'ndr',
  rto_initiated: 'rto_initiated',
  rto: 'rto_initiated',
  rto_delivered: 'rto_delivered',
  cancelled: 'cancelled',
}

export function normalizeShipmentStatus(raw) {
  const key = String(raw || '').trim().toLowerCase().replace(/\s+/g, '_')
  return EVENT_TO_SHIPMENT[key] || null
}

export function serializeShipment(doc) {
  if (!doc) return null
  const s = doc.toObject ? doc.toObject() : doc
  return {
    id: s._id.toString(),
    orderId: s.orderId?.toString?.() || s.orderId,
    provider: s.provider,
    status: s.status,
    carrier: s.carrier,
    awb: s.awb,
    url: s.url,
    labelUrl: s.labelUrl,
    events: s.events,
  }
}
