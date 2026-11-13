import { Router } from 'express'
import { z } from 'zod'
import { Wishlist } from './wishlist.model.js'
import { Product } from '../products/product.model.js'
import { asyncHandler, ok, AppError } from '../../utils/api.js'
import { validate } from '../../middleware/validate.js'
import { requireAuth } from '../../middleware/auth.js'
import {
  getVariantsWithStockForProducts,
  serializeProductCard,
} from '../products/catalog.service.js'

async function getOrCreateWishlist(userId) {
  let list = await Wishlist.findOne({ userId })
  if (!list) list = await Wishlist.create({ userId, items: [] })
  return list
}

export const wishlistRouter = Router()
wishlistRouter.use(requireAuth)

wishlistRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const list = await getOrCreateWishlist(req.user._id)
    const ids = list.items.map((i) => i.productId)
    const products = await Product.find({ _id: { $in: ids }, isActive: true }).lean()
    const variantsByProduct = await getVariantsWithStockForProducts(products.map((p) => p._id))
    // Preserve the order the customer saved them in.
    const order = new Map(ids.map((id, index) => [id.toString(), index]))
    const cards = products
      .sort((a, b) => order.get(a._id.toString()) - order.get(b._id.toString()))
      .map((p) => serializeProductCard(p, variantsByProduct.get(p._id.toString()) || []))
    ok(res, cards)
  }),
)

wishlistRouter.post(
  '/',
  validate(
    z.object({
      productId: z.string().min(1),
      variantId: z.string().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.body.productId)
    if (!product) throw new AppError('Product not found', 404, 'NOT_FOUND')
    const list = await getOrCreateWishlist(req.user._id)
    if (!list.items.some((i) => i.productId.toString() === req.body.productId)) {
      list.items.push({
        productId: req.body.productId,
        variantId: req.body.variantId,
      })
      await list.save()
    }
    ok(res, { ok: true }, 201)
  }),
)

wishlistRouter.delete(
  '/:productId',
  asyncHandler(async (req, res) => {
    const list = await getOrCreateWishlist(req.user._id)
    list.items = list.items.filter((i) => i.productId.toString() !== req.params.productId)
    await list.save()
    res.status(204).end()
  }),
)
