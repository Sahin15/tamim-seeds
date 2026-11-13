import crypto from 'crypto'
import { Router } from 'express'
import { z } from 'zod'
import { Cart } from './cart.model.js'
import { ProductVariant } from '../products/variant.model.js'
import { Product } from '../products/product.model.js'
import { Inventory } from '../inventory/inventory.model.js'
import { Coupon } from '../coupons/coupon.model.js'
import { StoreSettings } from '../settings/settings.model.js'
import { env } from '../../config/env.js'
import { asyncHandler, ok, AppError } from '../../utils/api.js'
import { validate } from '../../middleware/validate.js'
import { optionalAuth } from '../../middleware/auth.js'
import { quoteShipping, inferLineWeightGrams } from '../shipping/shipping.service.js'

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

function readGuestToken(req, res) {
  let raw = req.cookies?.guestCart
  if (!raw) {
    raw = crypto.randomBytes(24).toString('hex')
    res.cookie('guestCart', raw, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: env.NODE_ENV === 'production' ? 'strict' : 'lax',
      maxAge: 30 * 24 * 60 * 60 * 1000,
      path: '/',
    })
  }
  return raw
}

async function getOrCreateCart(req, res) {
  if (req.user) {
    let cart = await Cart.findOne({ userId: req.user?._id })
    if (!cart) cart = await Cart.create({ userId: req.user?._id, items: [] })
    const guestRaw = req.cookies?.guestCart
    if (guestRaw) {
      const guestCart = await Cart.findOne({ guestTokenHash: hashToken(guestRaw) })
      if (guestCart?.items?.length) {
        for (const incoming of guestCart.items) {
          const existing = cart.items.find((i) => i.variantId.toString() === incoming.variantId.toString())
          if (existing) existing.quantity += incoming.quantity
          else cart.items.push({ variantId: incoming.variantId, quantity: incoming.quantity })
        }
        if (guestCart.couponCode && !cart.couponCode) cart.couponCode = guestCart.couponCode
        await guestCart.deleteOne()
        await cart.save()
      }
      res.clearCookie('guestCart', { path: '/' })
    }
    return cart
  }

  const hash = hashToken(readGuestToken(req, res))
  let cart = await Cart.findOne({ guestTokenHash: hash })
  if (!cart) cart = await Cart.create({ guestTokenHash: hash, items: [] })
  return cart
}

async function validateCouponForCart(coupon, subtotalPaise, userId, productIdsInCart) {
  if (!coupon || !coupon.isActive) throw new AppError('Invalid coupon', 422, 'COUPON_INVALID')
  const now = new Date()
  if (coupon.startsAt && coupon.startsAt > now) {
    throw new AppError('Coupon is not active yet', 422, 'COUPON_NOT_STARTED')
  }
  if (coupon.endsAt && coupon.endsAt < now) {
    throw new AppError('Coupon has expired', 422, 'COUPON_EXPIRED')
  }
  if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) {
    throw new AppError('Coupon usage limit reached', 422, 'COUPON_EXHAUSTED')
  }
  if (subtotalPaise < (coupon.minSubtotalPaise || 0)) {
    throw new AppError(
      `Minimum order ${Math.ceil((coupon.minSubtotalPaise || 0) / 100)} required for this coupon`,
      422,
      'COUPON_MIN_SUBTOTAL',
    )
  }
  if (coupon.productIds?.length) {
    const allowed = new Set(coupon.productIds.map((id) => id.toString()))
    const hit = productIdsInCart.some((id) => allowed.has(id))
    if (!hit) throw new AppError('Coupon not valid for items in cart', 422, 'COUPON_PRODUCT')
  }
  if (userId && coupon.perUserLimit != null) {
    const { Order } = await import('../orders/order.model.js')
    const used = await Order.countDocuments({
      userId,
      'pricing.couponCode': coupon.code,
      status: { $nin: ['cancelled'] },
    })
    if (used >= coupon.perUserLimit) {
      throw new AppError('You have already used this coupon', 422, 'COUPON_USER_LIMIT')
    }
  }
  return true
}

function computeDiscount(coupon, subtotalPaise) {
  let discountPaise =
    coupon.type === 'percentage'
      ? Math.floor((subtotalPaise * coupon.value) / 100)
      : coupon.value
  if (coupon.maxDiscountPaise) discountPaise = Math.min(discountPaise, coupon.maxDiscountPaise)
  return Math.max(0, Math.min(discountPaise, subtotalPaise))
}

async function enrichCart(cart, userId, extras = {}) {
  const settings = (await StoreSettings.findOne({ key: 'default' })) || {
    shipping: { freeAbovePaise: 150000, defaultPaise: 7900 },
    defaultGstRateBps: 500,
  }

  const lines = []
  let subtotalPaise = 0
  let weightGrams = 0
  const productIdsInCart = []

  for (const item of cart.items) {
    const variant = await ProductVariant.findById(item.variantId)
    if (!variant || !variant.isActive) continue
    const product = await Product.findById(variant.productId)
    if (!product || !product.isActive) continue
    const inv = await Inventory.findOne({ variantId: variant._id })
    const availableQty = inv ? Math.max(0, inv.onHand - (inv.reserved || 0)) : 0
    const lineTotal = variant.pricePaise * item.quantity
    subtotalPaise += lineTotal
    const lineWeight = inferLineWeightGrams(variant, item.quantity)
    weightGrams += lineWeight
    productIdsInCart.push(product._id.toString())
    lines.push({
      variantId: variant._id.toString(),
      productId: product._id.toString(),
      name: product.name,
      slug: product.slug,
      sku: variant.sku,
      packLabel: variant.packLabel,
      imageUrl: product.images?.[0]?.url || '',
      pricePaise: variant.pricePaise,
      compareAtPaise: variant.compareAtPaise,
      minOrderQty: variant.minOrderQty,
      quantity: item.quantity,
      availableQty,
      weightGrams: lineWeight,
      lineTotalPaise: lineTotal,
    })
  }

  let discountPaise = 0
  let couponType
  let couponError = null
  if (cart.couponCode) {
    const coupon = await Coupon.findOne({ code: cart.couponCode.toUpperCase() })
    try {
      await validateCouponForCart(coupon, subtotalPaise, userId || cart.userId, productIdsInCart)
      couponType = coupon.type
      discountPaise = computeDiscount(coupon, subtotalPaise)
    } catch (err) {
      couponError = err.message
      cart.couponCode = undefined
      if (typeof cart.save === 'function') await cart.save()
    }
  }

  const taxable = Math.max(0, subtotalPaise - discountPaise)
  const ship = await quoteShipping({
    pincode: extras.pincode,
    weightGrams,
    subtotalPaise: taxable,
    cod: extras.paymentMethod === 'cod',
  })
  const shippingPaise = ship.error && extras.pincode ? 0 : ship.shippingPaise
  const codFeePaise = extras.paymentMethod === 'cod' && !ship.error ? ship.codFeePaise : 0
  const taxPaise = Math.floor((taxable * (settings.defaultGstRateBps || 0)) / 10000)
  const totalPaise = taxable + shippingPaise + taxPaise + codFeePaise

  return {
    items: lines,
    couponCode: cart.couponCode || null,
    couponError,
    weightGrams,
    shipping: ship,
    pricing: {
      subtotalPaise,
      discountPaise,
      shippingPaise,
      taxPaise,
      codFeePaise,
      totalPaise,
      couponCode: cart.couponCode || null,
      couponType,
    },
  }
}

export const cartRouter = Router()
cartRouter.use(optionalAuth)

const quoteItemsSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: z.string(),
        quantity: z.number().int().positive(),
      }),
    )
    .optional(),
  couponCode: z.string().optional(),
  pincode: z.string().regex(/^\d{6}$/).optional(),
  paymentMethod: z.enum(['prepaid', 'cod']).optional(),
})

cartRouter.post(
  '/quote',
  validate(quoteItemsSchema),
  asyncHandler(async (req, res) => {
    const cart = await getOrCreateCart(req, res)
    if (req.body.items?.length) {
      cart.items = []
      for (const incoming of req.body.items) {
        cart.items.push({ variantId: incoming.variantId, quantity: incoming.quantity })
      }
    }
    if (req.body.couponCode) cart.couponCode = req.body.couponCode.toUpperCase()
    await cart.save()
    ok(res, await enrichCart(cart, req.user?._id, {
      pincode: req.body.pincode,
      paymentMethod: req.body.paymentMethod,
    }))
  }),
)

cartRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const cart = await getOrCreateCart(req, res)
    ok(res, await enrichCart(cart, req.user?._id))
  }),
)

cartRouter.post(
  '/items',
  validate(
    z.object({
      variantId: z.string().min(1),
      quantity: z.number().int().positive().default(1),
    }),
  ),
  asyncHandler(async (req, res) => {
    const variant = await ProductVariant.findById(req.body.variantId)
    if (!variant || !variant.isActive) throw new AppError('Variant unavailable', 404, 'NOT_FOUND')
    const inv = await Inventory.findOne({ variantId: variant._id })
    const available = inv ? Math.max(0, inv.onHand - (inv.reserved || 0)) : 0
    const qty = Math.max(req.body.quantity, variant.minOrderQty || 1)
    if (qty > available) throw new AppError('Insufficient stock', 422, 'STOCK_INSUFFICIENT')

    const cart = await getOrCreateCart(req, res)
    const existing = cart.items.find((i) => i.variantId.toString() === variant._id.toString())
    if (existing) existing.quantity += qty
    else cart.items.push({ variantId: variant._id, quantity: qty })
    if (cart.items.length > 50) throw new AppError('Cart too large', 400, 'VALIDATION_ERROR')
    await cart.save()
    ok(res, await enrichCart(cart, req.user?._id))
  }),
)

cartRouter.patch(
  '/items/:variantId',
  validate(z.object({ quantity: z.number().int().min(0) })),
  asyncHandler(async (req, res) => {
    const cart = await getOrCreateCart(req, res)
    const item = cart.items.find((i) => i.variantId.toString() === req.params.variantId)
    if (!item) throw new AppError('Item not found', 404, 'NOT_FOUND')
    if (req.body.quantity === 0) {
      cart.items = cart.items.filter((i) => i.variantId.toString() !== req.params.variantId)
    } else {
      const variant = await ProductVariant.findById(req.params.variantId)
      if (req.body.quantity < (variant?.minOrderQty || 1)) {
        throw new AppError('Below minimum order quantity', 422, 'MOQ_NOT_MET')
      }
      const inv = await Inventory.findOne({ variantId: variant._id })
      const available = inv ? Math.max(0, inv.onHand - (inv.reserved || 0)) : 0
      if (req.body.quantity > available) {
        throw new AppError('Insufficient stock', 422, 'STOCK_INSUFFICIENT')
      }
      item.quantity = req.body.quantity
    }
    await cart.save()
    ok(res, await enrichCart(cart, req.user?._id))
  }),
)

cartRouter.delete(
  '/items/:variantId',
  asyncHandler(async (req, res) => {
    const cart = await getOrCreateCart(req, res)
    cart.items = cart.items.filter((i) => i.variantId.toString() !== req.params.variantId)
    await cart.save()
    ok(res, await enrichCart(cart, req.user?._id))
  }),
)

cartRouter.delete(
  '/',
  asyncHandler(async (req, res) => {
    const cart = await getOrCreateCart(req, res)
    cart.items = []
    cart.couponCode = undefined
    await cart.save()
    ok(res, await enrichCart(cart, req.user?._id))
  }),
)

cartRouter.post(
  '/coupon',
  validate(z.object({ code: z.string().min(2) })),
  asyncHandler(async (req, res) => {
    const coupon = await Coupon.findOne({ code: req.body.code.toUpperCase() })
    const cart = await getOrCreateCart(req, res)
    const preview = await enrichCart({ ...cart.toObject(), couponCode: undefined, items: cart.items }, req.user?._id)
    const productIds = preview.items.map((i) => i.productId)
    await validateCouponForCart(coupon, preview.pricing.subtotalPaise, req.user?._id, productIds)
    cart.couponCode = coupon.code
    await cart.save()
    ok(res, await enrichCart(cart, req.user?._id))
  }),
)

cartRouter.delete(
  '/coupon',
  asyncHandler(async (req, res) => {
    const cart = await getOrCreateCart(req, res)
    cart.couponCode = undefined
    await cart.save()
    ok(res, await enrichCart(cart, req.user?._id))
  }),
)

cartRouter.post(
  '/merge',
  validate(
    z.object({
      items: z.array(
        z.object({
          variantId: z.string(),
          quantity: z.number().int().positive(),
        }),
      ),
      couponCode: z.string().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const cart = await getOrCreateCart(req, res)
    for (const incoming of req.body.items) {
      const variant = await ProductVariant.findById(incoming.variantId)
      if (!variant || !variant.isActive) continue
      const inv = await Inventory.findOne({ variantId: variant._id })
      const available = inv ? Math.max(0, inv.onHand - (inv.reserved || 0)) : 0
      const existing = cart.items.find((i) => i.variantId.toString() === incoming.variantId)
      const nextQty = Math.min(
        available,
        (existing?.quantity || 0) + incoming.quantity,
      )
      if (nextQty <= 0) continue
      if (existing) existing.quantity = nextQty
      else cart.items.push({ variantId: incoming.variantId, quantity: nextQty })
    }
    if (req.body.couponCode) {
      cart.couponCode = req.body.couponCode.toUpperCase()
    }
    await cart.save()
    ok(res, await enrichCart(cart, req.user?._id))
  }),
)

export { enrichCart, getOrCreateCart, validateCouponForCart }
