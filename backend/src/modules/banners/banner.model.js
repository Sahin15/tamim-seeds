import mongoose from 'mongoose'

const bannerSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    subtitle: String,
    image: { publicId: String, url: String, alt: String },
    href: String,
    cta: String,
    placement: {
      type: String,
      enum: ['home_hero', 'home_mid', 'category_strip'],
      default: 'home_hero',
    },
    sortOrder: { type: Number, default: 0 },
    startsAt: Date,
    endsAt: Date,
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
)

bannerSchema.index({ placement: 1, isActive: 1, sortOrder: 1 })

export const Banner = mongoose.model('Banner', bannerSchema)
