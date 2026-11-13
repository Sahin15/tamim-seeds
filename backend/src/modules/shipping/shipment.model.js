import mongoose from 'mongoose'

export const SHIPMENT_STATUS = [
  'created',
  'picked_up',
  'in_transit',
  'out_for_delivery',
  'delivered',
  'ndr',
  'rto_initiated',
  'rto_delivered',
  'cancelled',
]

const shipmentSchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true, index: true },
    provider: { type: String, default: 'manual' },
    status: { type: String, enum: SHIPMENT_STATUS, default: 'created', index: true },
    carrier: { type: String, default: 'Courier' },
    awb: { type: String, required: true, index: true },
    url: String,
    labelUrl: String,
    weightGrams: { type: Number, default: 0 },
    events: [
      {
        status: String,
        at: { type: Date, default: Date.now },
        note: String,
        raw: mongoose.Schema.Types.Mixed,
      },
    ],
  },
  { timestamps: true },
)

export const Shipment = mongoose.model('Shipment', shipmentSchema)
