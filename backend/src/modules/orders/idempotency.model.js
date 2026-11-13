import mongoose from 'mongoose'

const idempotencySchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    scope: { type: String, required: true },
    statusCode: { type: Number, required: true },
    response: mongoose.Schema.Types.Mixed,
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
)

idempotencySchema.index({ key: 1, scope: 1 }, { unique: true })
idempotencySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export const IdempotencyKey = mongoose.model('IdempotencyKey', idempotencySchema)
