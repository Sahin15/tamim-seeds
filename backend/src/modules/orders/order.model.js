import mongoose from 'mongoose'
import { ORDER_STATUS } from '../../config/constants.js'

const orderItemSchema = new mongoose.Schema(
  {
    productId: mongoose.Schema.Types.ObjectId,
    variantId: mongoose.Schema.Types.ObjectId,
    name: String,
    slug: String,
    sku: String,
    packLabel: String,
    imageUrl: String,
    quantity: Number,
    unitPricePaise: Number,
    lineTotalPaise: Number,
  },
  { _id: false },
)

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    guestEmail: { type: String, lowercase: true, trim: true },
    guestPhone: { type: String, trim: true },
    isGuest: { type: Boolean, default: false },
    status: { type: String, enum: ORDER_STATUS, default: 'pending_payment', index: true },
    items: [orderItemSchema],
    shippingAddress: {
      fullName: String,
      phone: String,
      line1: String,
      line2: String,
      city: String,
      state: String,
      pincode: String,
      country: String,
    },
    pricing: {
      subtotalPaise: Number,
      discountPaise: { type: Number, default: 0 },
      shippingPaise: { type: Number, default: 0 },
      taxPaise: { type: Number, default: 0 },
      codFeePaise: { type: Number, default: 0 },
      totalPaise: Number,
      couponCode: String,
      couponType: String,
    },
    paymentMethod: { type: String, enum: ['prepaid', 'cod'], default: 'prepaid' },
    shippingMeta: {
      zone: String,
      etdDays: Number,
      pincode: String,
    },
    stockCommittedAt: Date,
    notes: String,
    adminNotes: { type: String, select: false },
    placedAt: { type: Date, default: Date.now },
    paidAt: Date,
    cancelledAt: Date,
    cancelReason: String,
    shippedAt: Date,
    deliveredAt: Date,
    tracking: { carrier: String, awb: String, url: String },
    restockedAt: Date,
    statusHistory: [
      {
        status: String,
        at: Date,
        note: String,
        actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      },
    ],
  },
  { timestamps: true },
)

orderSchema.index({ userId: 1, createdAt: -1 })
orderSchema.index({ status: 1, createdAt: -1 })
orderSchema.index({ guestEmail: 1, createdAt: -1 })

export const Order = mongoose.model('Order', orderSchema)
