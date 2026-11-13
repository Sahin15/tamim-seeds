import mongoose from 'mongoose'
import { COUPON_TYPES } from '../../config/constants.js'

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true },
    type: { type: String, enum: COUPON_TYPES, required: true },
    value: { type: Number, required: true },
    minSubtotalPaise: { type: Number, default: 0 },
    maxDiscountPaise: Number,
    startsAt: Date,
    endsAt: Date,
    usageLimit: Number,
    usedCount: { type: Number, default: 0 },
    perUserLimit: { type: Number, default: 1 },
    productIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
)

couponSchema.index({ isActive: 1, endsAt: 1 })

export const Coupon = mongoose.model('Coupon', couponSchema)
