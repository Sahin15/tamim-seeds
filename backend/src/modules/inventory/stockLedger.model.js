import mongoose from 'mongoose'

const stockLedgerSchema = new mongoose.Schema(
  {
    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductVariant',
      required: true,
      index: true,
    },
    delta: { type: Number, default: 0 },
    reservedDelta: { type: Number, default: 0 },
    reason: {
      type: String,
      enum: [
        'reserve',
        'release',
        'reserve_rollback',
        'expire_release',
        'cancel_release',
        'sale',
        'sale_unreserved',
        'restock',
        'refund_restock',
        'rto_restock',
        'return_restock',
        'admin_adjust',
      ],
      required: true,
    },
    refId: { type: mongoose.Schema.Types.ObjectId },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    note: String,
  },
  { timestamps: true },
)

stockLedgerSchema.index({ createdAt: -1 })

export const StockLedger = mongoose.model('StockLedger', stockLedgerSchema)
