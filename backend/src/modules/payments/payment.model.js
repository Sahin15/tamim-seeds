import mongoose from 'mongoose'
import { PAYMENT_STATUS } from '../../config/constants.js'

const paymentSchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    guestEmail: { type: String, lowercase: true, trim: true },
    provider: { type: String, default: 'razorpay' },
    status: { type: String, enum: PAYMENT_STATUS, default: 'created' },
    amountPaise: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    razorpayOrderId: { type: String, index: true },
    razorpayPaymentId: String,
    razorpaySignature: String,
    mock: { type: Boolean, default: false },
    failureReason: String,
    refunds: [
      {
        refundId: String,
        amountPaise: Number,
        at: Date,
        status: String,
        reason: String,
        actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      },
    ],
  },
  { timestamps: true },
)

export const Payment = mongoose.model('Payment', paymentSchema)
