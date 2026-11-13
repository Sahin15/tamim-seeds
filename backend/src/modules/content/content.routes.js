import { Router } from 'express'
import { z } from 'zod'
import { BlogPost } from './blog.model.js'
import { CropGuide } from './cropGuide.model.js'
import { Testimonial } from './testimonial.model.js'
import { ContactMessage } from './contact.model.js'
import { Banner } from '../banners/banner.model.js'
import { StoreSettings } from '../settings/settings.model.js'
import { Review } from '../reviews/review.model.js'
import { Product } from '../products/product.model.js'
import { Order } from '../orders/order.model.js'
import { Coupon } from '../coupons/coupon.model.js'
import { User } from '../users/user.model.js'
import { Notification } from '../notifications/notification.model.js'
import { Inventory } from '../inventory/inventory.model.js'
import { asyncHandler, ok, okList, AppError } from '../../utils/api.js'
import { parsePage, pageMeta } from '../../utils/pagination.js'
import { PAID_STATUSES } from '../../config/constants.js'
import { validate } from '../../middleware/validate.js'
import { requireAuth, requireAdmin } from '../../middleware/auth.js'
import { slugify } from '../products/catalog.service.js'
import {
  bannerSchema,
  blogSchema,
  contactMessageSchema,
  couponSchema,
  couponUpdateSchema,
  cropGuideSchema,
  settingsSchema,
  testimonialSchema,
} from './admin.schemas.js'

export const contentRouter = Router()

contentRouter.get(
  '/storefront-config',
  asyncHandler(async (req, res) => {
    let settings = await StoreSettings.findOne({ key: 'default' })
    if (!settings) settings = await StoreSettings.create({ key: 'default' })
    ok(res, {
      storeName: settings.storeName,
      legalName: settings.legalName,
      tagline: settings.tagline,
      slogan: settings.slogan,
      supportEmail: settings.supportEmail,
      supportPhone: settings.supportPhone,
      shipping: settings.shipping,
      homepageStats: settings.homepageStats,
      hero: settings.hero,
      social: settings.social,
      farmerSupportHtml: settings.farmerSupportHtml,
      aboutHtml: settings.aboutHtml,
      maintenanceMode: settings.maintenanceMode,
    })
  }),
)

contentRouter.get(
  '/active-offers',
  asyncHandler(async (req, res) => {
    const now = new Date()
    const coupons = await Coupon.find({ isActive: true }).sort({ createdAt: -1 }).lean()
    const offers = coupons
      .filter(
        (c) =>
          (!c.startsAt || c.startsAt <= now) &&
          (!c.endsAt || c.endsAt >= now) &&
          (c.usageLimit == null || c.usedCount < c.usageLimit),
      )
      .map((c) => ({
        id: c._id.toString(),
        code: c.code,
        type: c.type,
        value: c.value,
        minSubtotalPaise: c.minSubtotalPaise || 0,
        maxDiscountPaise: c.maxDiscountPaise || null,
        endsAt: c.endsAt || null,
        label:
          c.type === 'percentage'
            ? `${c.value}% off`
            : `₹${Math.round(c.value / 100)} off`,
      }))
    ok(res, offers)
  }),
)

contentRouter.get(
  '/banners',
  asyncHandler(async (req, res) => {
    const filter = { isActive: true }
    if (req.query.placement) filter.placement = req.query.placement
    const now = new Date()
    const banners = await Banner.find(filter).sort({ sortOrder: 1 }).lean()
    ok(
      res,
      banners
        .filter((b) => (!b.startsAt || b.startsAt <= now) && (!b.endsAt || b.endsAt >= now))
        .map((b) => ({ ...b, id: b._id.toString() })),
    )
  }),
)

contentRouter.get(
  '/testimonials',
  asyncHandler(async (req, res) => {
    const list = await Testimonial.find({ isActive: true }).sort({ sortOrder: 1 }).lean()
    ok(
      res,
      list.map((t) => ({ ...t, id: t._id.toString() })),
    )
  }),
)

contentRouter.get(
  '/blog',
  asyncHandler(async (req, res) => {
    const posts = await BlogPost.find({ isPublished: true }).sort({ publishedAt: -1 }).lean()
    ok(
      res,
      posts.map((p) => ({ ...p, id: p._id.toString() })),
    )
  }),
)

contentRouter.get(
  '/blog/:slug',
  asyncHandler(async (req, res) => {
    const post = await BlogPost.findOne({ slug: req.params.slug, isPublished: true }).lean()
    if (!post) throw new AppError('Not found', 404, 'NOT_FOUND')
    ok(res, { ...post, id: post._id.toString() })
  }),
)

contentRouter.get(
  '/crop-guide',
  asyncHandler(async (req, res) => {
    const list = await CropGuide.find({ isPublished: true }).sort({ title: 1 }).lean()
    ok(
      res,
      list.map((p) => ({ ...p, id: p._id.toString() })),
    )
  }),
)

contentRouter.get(
  '/crop-guide/:slug',
  asyncHandler(async (req, res) => {
    const item = await CropGuide.findOne({ slug: req.params.slug, isPublished: true }).lean()
    if (!item) throw new AppError('Not found', 404, 'NOT_FOUND')
    ok(res, { ...item, id: item._id.toString() })
  }),
)

contentRouter.post(
  '/contact',
  validate(
    z.object({
      name: z.string().min(2),
      email: z.string().email(),
      phone: z.string().optional(),
      subject: z.string().optional(),
      message: z.string().min(5),
    }),
  ),
  asyncHandler(async (req, res) => {
    const msg = await ContactMessage.create(req.body)
    ok(res, { id: msg._id.toString() }, 201)
  }),
)

export const reviewsRouter = Router()

reviewsRouter.get(
  '/products/:slug/reviews',
  asyncHandler(async (req, res) => {
    const product = await Product.findOne({ slug: req.params.slug })
    if (!product) throw new AppError('Not found', 404, 'NOT_FOUND')
    const reviews = await Review.find({ productId: product._id, status: 'approved' })
      .sort({ createdAt: -1 })
      .populate('userId', 'name')
      .lean()
    ok(
      res,
      reviews.map((r) => ({
        id: r._id.toString(),
        rating: r.rating,
        title: r.title,
        body: r.body,
        userName: r.userId?.name || 'Customer',
        createdAt: r.createdAt,
      })),
    )
  }),
)

reviewsRouter.post(
  '/',
  requireAuth,
  validate(
    z.object({
      productId: z.string(),
      orderId: z.string(),
      rating: z.number().int().min(1).max(5),
      title: z.string().optional(),
      body: z.string().min(5),
    }),
  ),
  asyncHandler(async (req, res) => {
    const order = await Order.findOne({
      _id: req.body.orderId,
      userId: req.user._id,
      status: 'delivered',
    })
    if (!order) throw new AppError('Eligible delivered order required', 422, 'VALIDATION_ERROR')
    const inOrder = order.items.some((i) => i.productId.toString() === req.body.productId)
    if (!inOrder) throw new AppError('Product not in order', 422, 'VALIDATION_ERROR')
    try {
      const review = await Review.create({
        ...req.body,
        userId: req.user._id,
        status: 'pending',
      })
      ok(res, { id: review._id.toString(), status: review.status }, 201)
    } catch (err) {
      if (err.code === 11000) throw new AppError('Already reviewed', 409, 'CONFLICT')
      throw err
    }
  }),
)

export const notificationsRouter = Router()
notificationsRouter.use(requireAuth)

notificationsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const list = await Notification.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(50)
    ok(
      res,
      list.map((n) => ({ ...n.toObject(), id: n._id.toString() })),
    )
  }),
)

notificationsRouter.post(
  '/:id/read',
  asyncHandler(async (req, res) => {
    await Notification.updateOne(
      { _id: req.params.id, userId: req.user._id },
      { status: 'read', readAt: new Date() },
    )
    res.status(204).end()
  }),
)

export const adminContentRouter = Router()
adminContentRouter.use(requireAuth, requireAdmin)

adminContentRouter.get(
  '/settings',
  asyncHandler(async (req, res) => {
    let settings = await StoreSettings.findOne({ key: 'default' })
    if (!settings) settings = await StoreSettings.create({ key: 'default' })
    ok(res, { ...settings.toObject(), id: settings._id.toString() })
  }),
)

adminContentRouter.patch(
  '/settings',
  validate(settingsSchema),
  asyncHandler(async (req, res) => {
    const settings = await StoreSettings.findOneAndUpdate({ key: 'default' }, req.body, {
      new: true,
      upsert: true,
      runValidators: true,
    })
    ok(res, { ...settings.toObject(), id: settings._id.toString() })
  }),
)

/**
 * Generic admin CRUD. `schema` is required so no collection is writable
 * without validation — Zod also strips keys the client should not control.
 */
function crud(Model, { schema, updateSchema, slugFrom, listFilter, maxLimit = 200, archiveField } = {}) {
  const router = Router()

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const filter = listFilter ? listFilter(req) : {}
      const { page, limit, skip } = parsePage(req, { defaultLimit: 50, maxLimit })
      const total = await Model.countDocuments(filter)
      const items = await Model.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
      okList(
        res,
        items.map((i) => ({ ...i, id: i._id.toString() })),
        pageMeta(total, page, limit),
      )
    }),
  )

  router.post(
    '/',
    validate(schema),
    asyncHandler(async (req, res) => {
      const body = { ...req.body }
      if (slugFrom === 'title' && !body.slug && body.title) body.slug = slugify(body.title)
      const doc = await Model.create(body)
      ok(res, { ...doc.toObject(), id: doc._id.toString() }, 201)
    }),
  )

  router.patch(
    '/:id',
    validate(updateSchema || schema.partial()),
    asyncHandler(async (req, res) => {
      const doc = await Model.findByIdAndUpdate(req.params.id, req.body, {
        new: true,
        runValidators: true,
      })
      if (!doc) throw new AppError('Not found', 404, 'NOT_FOUND')
      ok(res, { ...doc.toObject(), id: doc._id.toString() })
    }),
  )

  router.delete(
    '/:id',
    asyncHandler(async (req, res) => {
      if (archiveField) {
        const doc = await Model.findByIdAndUpdate(req.params.id, { [archiveField]: false }, { new: true })
        if (!doc) throw new AppError('Not found', 404, 'NOT_FOUND')
        return ok(res, { ...doc.toObject(), id: doc._id.toString(), archived: true })
      }
      await Model.findByIdAndDelete(req.params.id)
      res.status(204).end()
    }),
  )

  return router
}

adminContentRouter.use('/blog', crud(BlogPost, { schema: blogSchema, slugFrom: 'title', archiveField: 'isPublished' }))
adminContentRouter.use(
  '/crop-guides',
  crud(CropGuide, { schema: cropGuideSchema, slugFrom: 'title', archiveField: 'isPublished' }),
)
adminContentRouter.use('/testimonials', crud(Testimonial, { schema: testimonialSchema, archiveField: 'isActive' }))
adminContentRouter.use('/banners', crud(Banner, { schema: bannerSchema, archiveField: 'isActive' }))
adminContentRouter.use(
  '/coupons',
  crud(Coupon, { schema: couponSchema, updateSchema: couponUpdateSchema, archiveField: 'isActive' }),
)
adminContentRouter.use('/contact-messages', crud(ContactMessage, { schema: contactMessageSchema }))

adminContentRouter.get(
  '/reviews',
  asyncHandler(async (req, res) => {
    const filter = {}
    if (req.query.status) filter.status = req.query.status
    const { page, limit, skip } = parsePage(req, { defaultLimit: 50, maxLimit: 200 })
    const total = await Review.countDocuments(filter)
    const reviews = await Review.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('userId', 'name email')
      .populate('productId', 'name slug')
      .lean()
    okList(
      res,
      reviews.map((r) => ({ ...r, id: r._id.toString() })),
      pageMeta(total, page, limit),
    )
  }),
)

adminContentRouter.patch(
  '/reviews/:id',
  validate(
    z.object({
      status: z.enum(['pending', 'approved', 'rejected']),
      adminNote: z.string().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const review = await Review.findByIdAndUpdate(req.params.id, req.body, { new: true })
    if (!review) throw new AppError('Not found', 404, 'NOT_FOUND')
    if (req.body.status === 'approved' || req.body.status === 'rejected') {
      const agg = await Review.aggregate([
        { $match: { productId: review.productId, status: 'approved' } },
        { $group: { _id: '$productId', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
      ])
      const stats = agg[0]
      await Product.findByIdAndUpdate(review.productId, {
        averageRating: stats ? Math.round(stats.avg * 10) / 10 : 0,
        reviewCount: stats ? stats.count : 0,
      })
    }
    ok(res, { ...review.toObject(), id: review._id.toString() })
  }),
)

adminContentRouter.get(
  '/customers',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePage(req, { defaultLimit: 50, maxLimit: 200 })
    const filter = { role: 'customer' }
    if (req.query.q) {
      const q = String(req.query.q).trim()
      filter.$or = [
        { name: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
        { email: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
      ]
    }
    const total = await User.countDocuments(filter)
    const users = await User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean()
    okList(
      res,
      users.map((u) => ({
        id: u._id.toString(),
        name: u.name,
        email: u.email,
        phone: u.phone,
        status: u.status,
        createdAt: u.createdAt,
      })),
      pageMeta(total, page, limit),
    )
  }),
)

adminContentRouter.patch(
  '/customers/:id',
  validate(z.object({ status: z.enum(['active', 'blocked']) })),
  asyncHandler(async (req, res) => {
    const user = await User.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true })
    if (!user) throw new AppError('Not found', 404, 'NOT_FOUND')
    ok(res, user.toSafeJSON())
  }),
)

adminContentRouter.get(
  '/analytics',
  asyncHandler(async (req, res) => {
    const [revenueRow] = await Order.aggregate([
      { $match: { status: { $in: PAID_STATUSES } } },
      {
        $group: {
          _id: null,
          revenuePaise: { $sum: { $ifNull: ['$pricing.totalPaise', 0] } },
          orderCount: { $sum: 1 },
        },
      },
    ])
    const byStatus = await Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }])
    const newCustomers = await User.countDocuments({
      role: 'customer',
      createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
    })
    const lowStock = await Inventory.aggregate([
      {
        $addFields: {
          available: { $subtract: ['$onHand', { $ifNull: ['$reserved', 0] }] },
        },
      },
      { $match: { $expr: { $lte: ['$available', { $ifNull: ['$lowStockThreshold', 10] }] } } },
      {
        $lookup: {
          from: 'productvariants',
          localField: 'variantId',
          foreignField: '_id',
          as: 'variant',
        },
      },
      { $unwind: { path: '$variant', preserveNullAndEmptyArrays: true } },
      { $sort: { available: 1 } },
      { $limit: 10 },
      {
        $project: {
          _id: 0,
          variantId: { $toString: '$variantId' },
          sku: '$variant.sku',
          available: 1,
        },
      },
    ])
    const topProducts = await Order.aggregate([
      { $match: { status: { $in: PAID_STATUSES } } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.productId',
          name: { $first: '$items.name' },
          units: { $sum: '$items.quantity' },
        },
      },
      { $sort: { units: -1 } },
      { $limit: 5 },
      { $project: { _id: 0, productId: '$_id', name: 1, units: 1 } },
    ])

    ok(res, {
      revenuePaise: revenueRow?.revenuePaise || 0,
      orderCount: revenueRow?.orderCount || 0,
      orderCounts: Object.fromEntries(byStatus.map((s) => [s._id, s.count])),
      newCustomers,
      lowStock,
      topProducts,
    })
  }),
)
