import mongoose from 'mongoose'
import { PRODUCT_BADGES } from '../../config/constants.js'

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    brand: { type: String, default: 'Tamim Seeds' },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    cropType: { type: String, required: true, index: true },
    seedVariety: { type: String, default: '' },
    shortDescription: { type: String, default: '' },
    description: { type: String, default: '' },
    attributeLine: { type: String, default: '' },
    specifications: [{ key: String, value: String }],
    images: [
      {
        publicId: String,
        url: { type: String, required: true },
        alt: String,
        sortOrder: { type: Number, default: 0 },
        isPrimary: { type: Boolean, default: false },
      },
    ],
    seo: { title: String, description: String, ogImage: String },
    badges: [{ type: String, enum: PRODUCT_BADGES }],
    isFeatured: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
    publishedAt: Date,
    averageRating: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0 },
  },
  { timestamps: true },
)

productSchema.index({ isActive: 1, isFeatured: -1, createdAt: -1 })
productSchema.index({
  name: 'text',
  seedVariety: 'text',
  cropType: 'text',
  shortDescription: 'text',
  description: 'text',
})

export const Product = mongoose.model('Product', productSchema)
