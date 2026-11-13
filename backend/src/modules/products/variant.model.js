import mongoose from 'mongoose'
import { PACK_UNITS } from '../../config/constants.js'

const variantSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    sku: { type: String, required: true, unique: true },
    packLabel: { type: String, required: true },
    packQty: { type: Number, required: true },
    packUnit: { type: String, enum: PACK_UNITS, default: 'g' },
    weightGrams: { type: Number, default: 0 },
    pricePaise: { type: Number, required: true },
    compareAtPaise: { type: Number },
    minOrderQty: { type: Number, default: 1 },
    maxOrderQty: { type: Number },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
)

export const ProductVariant = mongoose.model('ProductVariant', variantSchema)
