import mongoose from 'mongoose'

const webhookEventSchema = new mongoose.Schema(
  {
    provider: { type: String, default: 'razorpay' },
    eventId: { type: String, required: true, unique: true },
    event: String,
    processedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
)

// Events are only useful as a replay guard; 30 days is well past any retry window.
webhookEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 })

export const WebhookEvent = mongoose.model('WebhookEvent', webhookEventSchema)
