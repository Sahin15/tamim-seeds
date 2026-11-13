import mongoose from 'mongoose'

const cropGuideSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    cropType: { type: String, required: true },
    excerpt: { type: String, default: '' },
    body: { type: String, default: '' },
    coverUrl: String,
    isPublished: { type: Boolean, default: false },
  },
  { timestamps: true },
)

export const CropGuide = mongoose.model('CropGuide', cropGuideSchema)
