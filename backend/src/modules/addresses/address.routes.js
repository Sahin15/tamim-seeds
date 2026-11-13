import { Router } from 'express'
import { Address } from './address.model.js'
import { addressBody } from './address.schema.js'
import { asyncHandler, ok, AppError } from '../../utils/api.js'
import { validate } from '../../middleware/validate.js'
import { requireAuth } from '../../middleware/auth.js'

export const addressesRouter = Router()
addressesRouter.use(requireAuth)

addressesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const list = await Address.find({ userId: req.user._id }).sort({ isDefault: -1, createdAt: -1 })
    ok(
      res,
      list.map((a) => ({ ...a.toObject(), id: a._id.toString() })),
    )
  }),
)

addressesRouter.post(
  '/',
  validate(addressBody),
  asyncHandler(async (req, res) => {
    if (req.body.isDefault) {
      await Address.updateMany({ userId: req.user._id }, { isDefault: false })
    }
    const count = await Address.countDocuments({ userId: req.user._id })
    const address = await Address.create({
      ...req.body,
      userId: req.user._id,
      isDefault: req.body.isDefault ?? count === 0,
    })
    ok(res, { ...address.toObject(), id: address._id.toString() }, 201)
  }),
)

addressesRouter.patch(
  '/:id',
  validate(addressBody.partial()),
  asyncHandler(async (req, res) => {
    const address = await Address.findOne({ _id: req.params.id, userId: req.user._id })
    if (!address) throw new AppError('Not found', 404, 'NOT_FOUND')
    if (req.body.isDefault) {
      await Address.updateMany({ userId: req.user._id }, { isDefault: false })
    }
    Object.assign(address, req.body)
    await address.save()
    ok(res, { ...address.toObject(), id: address._id.toString() })
  }),
)

addressesRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const address = await Address.findOneAndDelete({ _id: req.params.id, userId: req.user._id })
    if (!address) throw new AppError('Not found', 404, 'NOT_FOUND')
    res.status(204).end()
  }),
)

addressesRouter.post(
  '/:id/default',
  asyncHandler(async (req, res) => {
    const address = await Address.findOne({ _id: req.params.id, userId: req.user._id })
    if (!address) throw new AppError('Not found', 404, 'NOT_FOUND')
    await Address.updateMany({ userId: req.user._id }, { isDefault: false })
    address.isDefault = true
    await address.save()
    ok(res, { ...address.toObject(), id: address._id.toString() })
  }),
)
