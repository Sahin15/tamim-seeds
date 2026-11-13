import mongoose from 'mongoose'

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
})

export const Counter = mongoose.model('Counter', counterSchema)

export async function nextOrderNumber() {
  const year = new Date().getFullYear()
  const doc = await Counter.findByIdAndUpdate(
    `order-${year}`,
    { $inc: { seq: 1 } },
    { new: true, upsert: true },
  )
  return `TS-${year}-${String(doc.seq).padStart(6, '0')}`
}
