export const ROLES = {
  CUSTOMER: 'customer',
  ADMIN: 'admin',
}

export const USER_STATUS = {
  ACTIVE: 'active',
  BLOCKED: 'blocked',
}

export const ORDER_STATUS = [
  'pending_payment',
  'paid',
  'confirmed',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
  'delivery_failed',
  'rto',
  'returned',
  'cancelled',
  'refunded',
  'partially_refunded',
]

/**
 * Allowed next states. Anything not listed here is rejected with ORDER_STATE,
 * so an unpaid order can never be marked delivered and history cannot be rewound.
 */
export const ORDER_TRANSITIONS = {
  pending_payment: ['paid', 'cancelled'],
  paid: ['confirmed', 'cancelled', 'refunded', 'partially_refunded'],
  confirmed: ['packed', 'cancelled', 'refunded', 'partially_refunded'],
  packed: ['shipped', 'cancelled', 'refunded', 'partially_refunded'],
  shipped: ['out_for_delivery', 'delivered', 'delivery_failed'],
  out_for_delivery: ['delivered', 'delivery_failed'],
  delivery_failed: ['out_for_delivery', 'rto'],
  rto: ['returned'],
  delivered: ['returned'],
  returned: ['refunded', 'partially_refunded'],
  partially_refunded: ['refunded'],
  refunded: [],
  cancelled: [],
}

/** Statuses after which stock has left the warehouse. */
export const DISPATCHED_STATUSES = ['shipped', 'out_for_delivery', 'delivered', 'delivery_failed', 'rto']

/** Statuses that mean money has been taken. */
export const PAID_STATUSES = [
  'paid',
  'confirmed',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
  'delivery_failed',
  'rto',
  'returned',
]

export function canTransition(from, to) {
  return (ORDER_TRANSITIONS[from] || []).includes(to)
}

export const PAYMENT_STATUS = [
  'created',
  'authorized',
  'captured',
  'failed',
  'refunded',
  'partially_refunded',
]

export const COUPON_TYPES = ['percentage', 'fixed']

export const REVIEW_STATUS = ['pending', 'approved', 'rejected']

export const PACK_UNITS = ['g', 'kg', 'seeds', 'packet']

export const PRODUCT_BADGES = ['bestseller', 'popular', 'new']
