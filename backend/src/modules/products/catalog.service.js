import { Product } from './product.model.js'
import { ProductVariant } from './variant.model.js'
import { Inventory } from '../inventory/inventory.model.js'
import { Category } from '../categories/category.model.js'

export function slugify(text) {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

function toVariantCard(variant, inventory) {
  const availableQty = inventory
    ? Math.max(0, inventory.onHand - (inventory.reserved || 0))
    : 0
  return {
    id: variant._id.toString(),
    sku: variant.sku,
    packLabel: variant.packLabel,
    packQty: variant.packQty,
    packUnit: variant.packUnit,
    pricePaise: variant.pricePaise,
    compareAtPaise: variant.compareAtPaise,
    minOrderQty: variant.minOrderQty,
    maxOrderQty: variant.maxOrderQty,
    availableQty,
    isActive: variant.isActive,
  }
}

/**
 * Load variants + stock for many products in two queries instead of two per
 * product. Returns a Map of productId -> variant cards.
 */
export async function getVariantsWithStockForProducts(productIds) {
  const grouped = new Map(productIds.map((id) => [id.toString(), []]))
  if (!productIds.length) return grouped

  const variants = await ProductVariant.find({
    productId: { $in: productIds },
    isActive: true,
  }).lean()

  const inventories = await Inventory.find({
    variantId: { $in: variants.map((v) => v._id) },
  }).lean()
  const invMap = new Map(inventories.map((i) => [i.variantId.toString(), i]))

  for (const variant of variants) {
    const key = variant.productId.toString()
    if (!grouped.has(key)) grouped.set(key, [])
    grouped.get(key).push(toVariantCard(variant, invMap.get(variant._id.toString())))
  }
  return grouped
}

export async function getVariantsWithStock(productId) {
  const grouped = await getVariantsWithStockForProducts([productId])
  return grouped.get(productId.toString()) || []
}

export function serializeProductCard(product, variants = []) {
  const active = variants.filter((v) => v.isActive !== false)
  const prices = active.map((v) => v.pricePaise)
  const priceFromPaise = prices.length ? Math.min(...prices) : 0
  const cheapest = [...active].sort((a, b) => a.pricePaise - b.pricePaise)[0]
  const inStock = active.some((v) => (v.availableQty ?? 0) > 0)
  return {
    id: product._id.toString(),
    name: product.name,
    slug: product.slug,
    brand: product.brand,
    categoryId: product.categoryId?.toString?.() || product.categoryId,
    cropType: product.cropType,
    seedVariety: product.seedVariety,
    shortDescription: product.shortDescription,
    attributeLine: product.attributeLine,
    images: product.images,
    badges: product.badges || [],
    isFeatured: product.isFeatured,
    averageRating: product.averageRating,
    reviewCount: product.reviewCount,
    priceFromPaise,
    compareAtPaise: cheapest?.compareAtPaise,
    inStock,
    primaryImage: product.images?.find((i) => i.isPrimary) || product.images?.[0] || null,
    defaultVariant: cheapest || null,
    variants: active,
  }
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Resolve the set of product ids that currently have sellable stock.
 * Done in the database so the in-stock filter can be applied before paging.
 */
async function inStockProductIds() {
  const rows = await Inventory.aggregate([
    { $addFields: { available: { $subtract: ['$onHand', { $ifNull: ['$reserved', 0] }] } } },
    { $match: { available: { $gt: 0 } } },
    {
      $lookup: {
        from: 'productvariants',
        localField: 'variantId',
        foreignField: '_id',
        as: 'variant',
      },
    },
    { $unwind: '$variant' },
    { $match: { 'variant.isActive': true } },
    { $group: { _id: '$variant.productId' } },
  ])
  return rows.map((r) => r._id)
}

async function priceMatchedProductIds(minPricePaise, maxPricePaise) {
  const priceMatch = {}
  if (minPricePaise != null && !Number.isNaN(minPricePaise)) priceMatch.$gte = minPricePaise
  if (maxPricePaise != null && !Number.isNaN(maxPricePaise)) priceMatch.$lte = maxPricePaise
  const variantFilter = { isActive: true }
  if (Object.keys(priceMatch).length) variantFilter.pricePaise = priceMatch
  return ProductVariant.distinct('productId', variantFilter)
}

export async function loadProductCards(filter = {}, options = {}) {
  const {
    q,
    category,
    cropType,
    badge,
    featured,
    inStock,
    minPricePaise,
    maxPricePaise,
    sort = 'featured',
    page = 1,
    limit = 20,
  } = { ...filter, ...options }

  const query = { isActive: true }
  if (featured) query.isFeatured = true
  if (cropType) query.cropType = cropType
  if (badge) query.badges = badge
  if (category) {
    const cat = await Category.findOne({ slug: category, isActive: true })
    if (!cat) return { items: [], total: 0 }
    query.categoryId = cat._id
  }
  if (q && String(q).trim()) {
    const terms = String(q).trim().split(/\s+/).filter(Boolean).slice(0, 5)
    if (terms.length) {
      query.$and = terms.map((term) => {
        const rx = new RegExp(escapeRegex(term), 'i')
        return {
          $or: [
            { name: rx },
            { cropType: rx },
            { seedVariety: rx },
            { attributeLine: rx },
            { shortDescription: rx },
          ],
        }
      })
    }
  }

  let allowedIds = null
  const intersect = (ids) => {
    const set = new Set(ids.map((id) => id.toString()))
    allowedIds = allowedIds ? allowedIds.filter((id) => set.has(id.toString())) : ids
  }
  // Narrow before paging so page counts and totals stay truthful.
  if (inStock) intersect(await inStockProductIds())
  if (minPricePaise != null || maxPricePaise != null) {
    intersect(await priceMatchedProductIds(minPricePaise, maxPricePaise))
  }
  if (allowedIds !== null) query._id = { $in: allowedIds }

  let sortSpec = { isFeatured: -1, createdAt: -1 }
  if (sort === 'newest') sortSpec = { createdAt: -1 }
  if (sort === 'rating') sortSpec = { averageRating: -1 }

  const total = await Product.countDocuments(query)
  const products = await Product.find(query)
    .sort(sortSpec)
    .skip((page - 1) * limit)
    .limit(limit)
    .lean()

  const variantsByProduct = await getVariantsWithStockForProducts(products.map((p) => p._id))
  const cards = products.map((p) =>
    serializeProductCard(p, variantsByProduct.get(p._id.toString()) || []),
  )

  if (sort === 'price_asc') cards.sort((a, b) => a.priceFromPaise - b.priceFromPaise)
  if (sort === 'price_desc') cards.sort((a, b) => b.priceFromPaise - a.priceFromPaise)

  return { items: cards, total }
}

export async function getProductDetail(slug) {
  const product = await Product.findOne({ slug, isActive: true }).lean()
  if (!product) return null
  const variants = await getVariantsWithStock(product._id)
  const category = await Category.findById(product.categoryId).lean()
  return {
    ...serializeProductCard(product, variants),
    description: product.description,
    specifications: product.specifications,
    seo: product.seo,
    categorySlug: category?.slug,
    categoryName: category?.name,
    variants,
  }
}
