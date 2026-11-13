import mongoose from 'mongoose'

export const SHIPPING_ZONES = ['local', 'metro', 'regional', 'rest', 'ne_jk']

const serviceabilitySchema = new mongoose.Schema(
  {
    pincode: { type: String, required: true, unique: true, index: true },
    serviceable: { type: Boolean, default: true },
    codAvailable: { type: Boolean, default: true },
    zone: { type: String, enum: SHIPPING_ZONES, default: 'rest' },
    etdDays: { type: Number, default: 5, min: 1, max: 30 },
    city: String,
    state: String,
  },
  { timestamps: true },
)

export const Serviceability = mongoose.model('Serviceability', serviceabilitySchema)
