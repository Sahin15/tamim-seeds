import mongoose from 'mongoose'

const inventorySchema = new mongoose.Schema(
  {
    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductVariant',
      required: true,
      unique: true,
    },
    onHand: { type: Number, default: 0, min: 0 },
    reserved: { type: Number, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 10 },
    trackInventory: { type: Boolean, default: true },
  },
  { timestamps: true },
)

inventorySchema.virtual('available').get(function available() {
  return Math.max(0, this.onHand - this.reserved)
})

export const Inventory = mongoose.model('Inventory', inventorySchema)
