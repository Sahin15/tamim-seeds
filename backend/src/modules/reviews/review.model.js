import mongoose from 'mongoose'
import { REVIEW_STATUS } from '../../config/constants.js'

const reviewSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: String,
    body: { type: String, required: true },
    status: { type: String, enum: REVIEW_STATUS, default: 'pending' },
    adminNote: String,
  },
  { timestamps: true },
)

reviewSchema.index({ productId: 1, userId: 1 }, { unique: true })
reviewSchema.index({ productId: 1, status: 1 })

export const Review = mongoose.model('Review', reviewSchema)
