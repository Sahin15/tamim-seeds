import { Router } from 'express'
import { z } from 'zod'
import { Product } from './product.model.js'
import { ProductVariant } from './variant.model.js'
import { Inventory } from '../inventory/inventory.model.js'
import { getProductDetail, loadProductCards, slugify } from './catalog.service.js'
import { asyncHandler, ok, okList, AppError } from '../../utils/api.js'
import { parsePage, pageMeta } from '../../utils/pagination.js'
import { validate } from '../../middleware/validate.js'
import { requireAuth, requireAdmin } from '../../middleware/auth.js'
import { productUpdateSchema, variantUpdateSchema } from '../content/admin.schemas.js'

export const productsRouter = Router()

productsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page || 1)
    const limit = Math.min(Number(req.query.limit || 20), 50)
    const minPrice = req.query.minPrice != null && req.query.minPrice !== '' ? Number(req.query.minPrice) * 100 : undefined
    const maxPrice = req.query.maxPrice != null && req.query.maxPrice !== '' ? Number(req.query.maxPrice) * 100 : undefined
    const [{ items, total }, rawCropTypes] = await Promise.all([
      loadProductCards(
        {
          q: req.query.q,
          category: req.query.category,
          cropType: req.query.cropType,
          badge: req.query.badge || undefined,
          featured: req.query.featured === 'true' || req.query.featured === '1',
          inStock: req.query.inStock === 'true' || req.query.inStock === '1',
          minPricePaise: minPrice,
          maxPricePaise: maxPrice,
        },
        { sort: req.query.sort || 'featured', page, limit },
      ),
      Product.distinct('cropType', { isActive: true }),
    ])
    const cropTypes = rawCropTypes.filter(Boolean).sort()
    okList(res, items, {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      cropTypes,
    })
  }),
)

productsRouter.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const product = await getProductDetail(req.params.slug)
    if (!product) throw new AppError('Product not found', 404, 'NOT_FOUND')
    ok(res, product)
  }),
)

export const adminProductsRouter = Router()
adminProductsRouter.use(requireAuth, requireAdmin)

adminProductsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePage(req, { defaultLimit: 50, maxLimit: 200 })
    const filter = {}
    if (req.query.q) filter.$text = { $search: String(req.query.q) }
    if (req.query.isActive === 'true') filter.isActive = true
    if (req.query.isActive === 'false') filter.isActive = false
    const total = await Product.countDocuments(filter)
    const products = await Product.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean()
    const ids = products.map((p) => p._id)
    const variants = await ProductVariant.find({ productId: { $in: ids } }).lean()
    const inv = await Inventory.find({
      variantId: { $in: variants.map((v) => v._id) },
    }).lean()
    const invMap = Object.fromEntries(inv.map((i) => [i.variantId.toString(), i]))
    okList(
      res,
      products.map((p) => {
        const pVars = variants
          .filter((v) => v.productId.toString() === p._id.toString())
          .map((v) => {
            const stock = invMap[v._id.toString()]
            return {
              ...v,
              id: v._id.toString(),
              onHand: stock?.onHand ?? 0,
              reserved: stock?.reserved ?? 0,
              available: Math.max(0, (stock?.onHand ?? 0) - (stock?.reserved ?? 0)),
              lowStockThreshold: stock?.lowStockThreshold ?? 10,
            }
          })
        return {
          ...p,
          id: p._id.toString(),
          variants: pVars,
          priceFromPaise: pVars.length ? Math.min(...pVars.map((v) => v.pricePaise)) : null,
        }
      }),
      pageMeta(total, page, limit),
    )
  }),
)

adminProductsRouter.post(
  '/',
  validate(
    z.object({
      name: z.string().min(2),
      slug: z.string().optional(),
      categoryId: z.string().min(1),
      cropType: z.string().min(1),
      seedVariety: z.string().optional(),
      shortDescription: z.string().optional(),
      description: z.string().optional(),
      attributeLine: z.string().optional(),
      specifications: z.array(z.object({ key: z.string(), value: z.string() })).optional(),
      images: z
        .array(
          z.object({
            url: z.string().min(1),
            alt: z.string().optional(),
            isPrimary: z.boolean().optional(),
          }),
        )
        .optional(),
      badges: z.array(z.enum(['bestseller', 'popular', 'new'])).optional(),
      isFeatured: z.boolean().optional(),
      isActive: z.boolean().optional(),
      variants: z
        .array(
          z.object({
            sku: z.string(),
            packLabel: z.string(),
            packQty: z.number(),
            packUnit: z.enum(['g', 'kg', 'seeds', 'packet']).optional(),
            pricePaise: z.number().int().positive(),
            compareAtPaise: z.number().int().positive().optional(),
            minOrderQty: z.number().int().positive().optional(),
            onHand: z.number().int().min(0).optional(),
          }),
        )
        .optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const slug = req.body.slug || slugify(req.body.name)
    const { variants = [], ...rest } = req.body
    const product = await Product.create({
      ...rest,
      slug,
      publishedAt: new Date(),
    })
    for (const v of variants) {
      const variant = await ProductVariant.create({
        productId: product._id,
        sku: v.sku,
        packLabel: v.packLabel,
        packQty: v.packQty,
        packUnit: v.packUnit || 'g',
        pricePaise: v.pricePaise,
        compareAtPaise: v.compareAtPaise,
        minOrderQty: v.minOrderQty || 1,
      })
      await Inventory.create({ variantId: variant._id, onHand: v.onHand ?? 100 })
    }
    ok(res, { ...product.toObject(), id: product._id.toString() }, 201)
  }),
)

adminProductsRouter.patch(
  '/:id',
  validate(productUpdateSchema),
  asyncHandler(async (req, res) => {
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    })
    if (!product) throw new AppError('Not found', 404, 'NOT_FOUND')
    ok(res, { ...product.toObject(), id: product._id.toString() })
  }),
)

adminProductsRouter.post(
  '/:id/variants',
  validate(
    z.object({
      sku: z.string(),
      packLabel: z.string(),
      packQty: z.number(),
      packUnit: z.enum(['g', 'kg', 'seeds', 'packet']).optional(),
      pricePaise: z.number().int().positive(),
      compareAtPaise: z.number().int().positive().optional(),
      minOrderQty: z.number().int().positive().optional(),
      onHand: z.number().int().min(0).optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id)
    if (!product) throw new AppError('Not found', 404, 'NOT_FOUND')
    const variant = await ProductVariant.create({
      productId: product._id,
      ...req.body,
      packUnit: req.body.packUnit || 'g',
      minOrderQty: req.body.minOrderQty || 1,
    })
    await Inventory.create({ variantId: variant._id, onHand: req.body.onHand ?? 0 })
    ok(res, { ...variant.toObject(), id: variant._id.toString() }, 201)
  }),
)

adminProductsRouter.patch(
  '/variants/:id',
  validate(variantUpdateSchema),
  asyncHandler(async (req, res) => {
    const variant = await ProductVariant.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    })
    if (!variant) throw new AppError('Not found', 404, 'NOT_FOUND')
    ok(res, { ...variant.toObject(), id: variant._id.toString() })
  }),
)

export const adminInventoryRouter = Router()
adminInventoryRouter.use(requireAuth, requireAdmin)

adminInventoryRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePage(req, { defaultLimit: 100, maxLimit: 500 })
    const lowOnly = req.query.lowStock === '1'
    const inventories = await Inventory.find()
      .populate({
        path: 'variantId',
        populate: { path: 'productId', select: 'name slug' },
      })
      .lean()
    let rows = inventories.map((i) => ({
      id: i._id.toString(),
      variantId: i.variantId?._id?.toString() || i.variantId?.toString(),
      productName: i.variantId?.productId?.name || '—',
      productSlug: i.variantId?.productId?.slug,
      sku: i.variantId?.sku,
      packLabel: i.variantId?.packLabel,
      pricePaise: i.variantId?.pricePaise,
      compareAtPaise: i.variantId?.compareAtPaise,
      onHand: i.onHand,
      reserved: i.reserved || 0,
      lowStockThreshold: i.lowStockThreshold ?? 10,
      available: Math.max(0, i.onHand - (i.reserved || 0)),
    }))
    if (lowOnly) rows = rows.filter((r) => r.available <= r.lowStockThreshold)
    const total = rows.length
    const pageRows = rows.slice(skip, skip + limit)
    okList(res, pageRows, pageMeta(total, page, limit))
  }),
)

adminInventoryRouter.patch(
  '/:variantId',
  validate(
    z.object({
      onHand: z.number().int().min(0).optional(),
      reserved: z.number().int().min(0).optional(),
      lowStockThreshold: z.number().int().min(0).optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const inv = await Inventory.findOneAndUpdate({ variantId: req.params.variantId }, req.body, {
      new: true,
    })
    if (!inv) throw new AppError('Not found', 404, 'NOT_FOUND')
    ok(res, { ...inv.toObject(), id: inv._id.toString() })
  }),
)
