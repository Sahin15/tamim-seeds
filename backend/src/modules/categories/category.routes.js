import { Router } from 'express'
import { z } from 'zod'
import { Category } from './category.model.js'
import { Product } from '../products/product.model.js'
import { asyncHandler, ok, okList, AppError } from '../../utils/api.js'
import { validate } from '../../middleware/validate.js'
import { requireAuth, requireAdmin } from '../../middleware/auth.js'
import { slugify } from '../products/catalog.service.js'

export const categoriesRouter = Router()

categoriesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = { isActive: true }
    if (req.query.home === '1') filter.showOnHome = true
    const cats = await Category.find(filter).sort({ sortOrder: 1, name: 1 }).lean()
    ok(
      res,
      cats.map((c) => ({
        id: c._id.toString(),
        name: c.name,
        slug: c.slug,
        description: c.description,
        image: c.image,
        showOnHome: c.showOnHome,
        sortOrder: c.sortOrder,
      })),
    )
  }),
)

categoriesRouter.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const cat = await Category.findOne({ slug: req.params.slug, isActive: true }).lean()
    if (!cat) throw new AppError('Category not found', 404, 'NOT_FOUND')
    ok(res, {
      id: cat._id.toString(),
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      image: cat.image,
    })
  }),
)

export const adminCategoriesRouter = Router()
adminCategoriesRouter.use(requireAuth, requireAdmin)

adminCategoriesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const cats = await Category.find().sort({ sortOrder: 1 }).lean()
    ok(
      res,
      cats.map((c) => ({ ...c, id: c._id.toString() })),
    )
  }),
)

adminCategoriesRouter.post(
  '/',
  validate(
    z.object({
      name: z.string().min(2),
      slug: z.string().optional(),
      description: z.string().optional(),
      image: z.object({ url: z.string().min(1), alt: z.string().optional() }).optional(),
      sortOrder: z.number().optional(),
      showOnHome: z.boolean().optional(),
      isActive: z.boolean().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const slug = req.body.slug || slugify(req.body.name)
    const cat = await Category.create({ ...req.body, slug })
    ok(res, { ...cat.toObject(), id: cat._id.toString() }, 201)
  }),
)

adminCategoriesRouter.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const cat = await Category.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    })
    if (!cat) throw new AppError('Not found', 404, 'NOT_FOUND')
    ok(res, { ...cat.toObject(), id: cat._id.toString() })
  }),
)

adminCategoriesRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const productCount = await Product.countDocuments({ categoryId: req.params.id })
    if (productCount > 0) {
      throw new AppError(
        `Cannot archive this category — ${productCount} product(s) still use it`,
        422,
        'CATEGORY_IN_USE',
      )
    }
    const cat = await Category.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true })
    if (!cat) throw new AppError('Not found', 404, 'NOT_FOUND')
    ok(res, { ...cat.toObject(), id: cat._id.toString(), archived: true })
  }),
)
