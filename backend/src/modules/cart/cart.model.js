import mongoose from 'mongoose'

const cartItemSchema = new mongoose.Schema(
  {
    variantId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductVariant', required: true },
    quantity: { type: Number, required: true, min: 1 },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false },
)

const cartSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', unique: true, sparse: true },
    guestTokenHash: { type: String, unique: true, sparse: true },
    items: [cartItemSchema],
    couponCode: { type: String },
  },
  { timestamps: true },
)

export const Cart = mongoose.model('Cart', cartSchema)
