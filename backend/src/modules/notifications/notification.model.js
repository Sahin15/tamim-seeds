import mongoose from 'mongoose'

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    channel: { type: String, enum: ['in_app', 'email', 'sms', 'whatsapp'], default: 'in_app' },
    template: String,
    title: String,
    body: String,
    data: mongoose.Schema.Types.Mixed,
    status: { type: String, enum: ['queued', 'sent', 'failed', 'read'], default: 'queued' },
    readAt: Date,
  },
  { timestamps: true },
)

notificationSchema.index({ userId: 1, createdAt: -1 })

export const Notification = mongoose.model('Notification', notificationSchema)
