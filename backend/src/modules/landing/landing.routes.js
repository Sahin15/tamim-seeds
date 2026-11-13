import { Router } from 'express'
import { LandingPage } from './landing.model.js'
import { Product } from '../products/product.model.js'
import { ProductVariant } from '../products/variant.model.js'
import { Inventory } from '../inventory/inventory.model.js'
import { asyncHandler, ok, AppError } from '../../utils/api.js'
import { requireAuth, requireAdmin } from '../../middleware/auth.js'

async function getOrCreateLanding() {
  let doc = await LandingPage.findOne({ key: 'ads-campaign' })
  if (!doc) doc = await LandingPage.create({ key: 'ads-campaign' })
  return doc
}

function serialize(doc) {
  const o = doc.toObject ? doc.toObject() : doc
  return { ...o, id: o._id.toString() }
}

async function featuredProducts(limit = 6) {
  const products = await Product.find({ isActive: true, isFeatured: true })
    .sort({ publishedAt: -1 })
    .limit(limit)
    .lean()
  const ids = products.map((p) => p._id)
  const variants = await ProductVariant.find({ productId: { $in: ids }, isActive: true }).lean()
  const inv = await Inventory.find({
    variantId: { $in: variants.map((v) => v._id) },
  }).lean()
  const invMap = Object.fromEntries(inv.map((i) => [i.variantId.toString(), i.onHand - (i.reserved || 0)]))

  return products.map((p) => {
    const pVars = variants.filter((v) => v.productId.toString() === p._id.toString())
    const primary = p.images?.find((i) => i.isPrimary) || p.images?.[0]
    const cheapest = [...pVars].sort((a, b) => a.pricePaise - b.pricePaise)[0]
    return {
      id: p._id.toString(),
      name: p.name,
      slug: p.slug,
      shortDescription: p.shortDescription,
      attributeLine: p.attributeLine,
      badges: p.badges,
      primaryImage: primary,
      priceFromPaise: cheapest?.pricePaise,
      compareAtPaise: cheapest?.compareAtPaise,
      inStock: pVars.some((v) => (invMap[v._id.toString()] ?? 0) > 0),
    }
  })
}

export const landingRouter = Router()

landingRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const doc = await getOrCreateLanding()
    if (!doc.isPublished) throw new AppError('Landing page unavailable', 404, 'NOT_FOUND')
    const products = await featuredProducts(6)
    ok(res, { ...serialize(doc), featuredProducts: products })
  }),
)

export const adminLandingRouter = Router()
adminLandingRouter.use(requireAuth, requireAdmin)

adminLandingRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const doc = await getOrCreateLanding()
    ok(res, serialize(doc))
  }),
)

adminLandingRouter.put(
  '/',
  asyncHandler(async (req, res) => {
    const allowed = { ...req.body }
    delete allowed._id
    delete allowed.id
    delete allowed.key
    delete allowed.createdAt
    delete allowed.updatedAt
    delete allowed.__v
    delete allowed.featuredProducts

    const doc = await LandingPage.findOneAndUpdate(
      { key: 'ads-campaign' },
      { $set: { ...allowed, key: 'ads-campaign' } },
      { new: true, upsert: true, runValidators: true },
    )
    ok(res, serialize(doc))
  }),
)
