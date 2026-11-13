import { Inventory } from './inventory.model.js'
import { StockLedger } from './stockLedger.model.js'
import { AppError } from '../../utils/api.js'

/**
 * Every mutation here is a single conditional updateOne so it stays correct
 * under concurrency with or without an enclosing transaction.
 */

function withSession(session) {
  return session ? { session } : {}
}

async function record(entry, session) {
  const doc = { ...entry }
  if (!doc.refId) delete doc.refId
  if (session) await StockLedger.create([doc], { session })
  else await StockLedger.create(doc)
}

/** Hold units for an order that has not been paid for yet. */
export async function reserveStock({ variantId, quantity, orderId, session }) {
  const res = await Inventory.updateOne(
    {
      variantId,
      $expr: { $gte: [{ $subtract: ['$onHand', '$reserved'] }, quantity] },
    },
    { $inc: { reserved: quantity } },
    withSession(session),
  )
  if (res.modifiedCount !== 1) return false
  await record(
    { variantId, delta: 0, reservedDelta: quantity, reason: 'reserve', refId: orderId || undefined },
    session,
  )
  return true
}

/** Give held units back without selling them. */
export async function releaseStock({ variantId, quantity, orderId, reason = 'release', session }) {
  const res = await Inventory.updateOne(
    { variantId, reserved: { $gte: quantity } },
    { $inc: { reserved: -quantity } },
    withSession(session),
  )
  if (res.modifiedCount !== 1) return false
  await record(
    { variantId, delta: 0, reservedDelta: -quantity, reason, refId: orderId },
    session,
  )
  return true
}

/** Convert a reservation into a sale. */
export async function commitStock({ variantId, quantity, orderId, session }) {
  const res = await Inventory.updateOne(
    { variantId, reserved: { $gte: quantity }, onHand: { $gte: quantity } },
    { $inc: { reserved: -quantity, onHand: -quantity } },
    withSession(session),
  )
  if (res.modifiedCount === 1) {
    await record(
      { variantId, delta: -quantity, reservedDelta: -quantity, reason: 'sale', refId: orderId },
      session,
    )
    return true
  }

  // Order predates reservations (or the reservation was already released):
  // fall back to a plain decrement so legacy orders can still be captured.
  const fallback = await Inventory.updateOne(
    { variantId, onHand: { $gte: quantity } },
    { $inc: { onHand: -quantity } },
    withSession(session),
  )
  if (fallback.modifiedCount !== 1) {
    throw new AppError('Stock insufficient at capture', 422, 'STOCK_INSUFFICIENT')
  }
  await record(
    { variantId, delta: -quantity, reservedDelta: 0, reason: 'sale_unreserved', refId: orderId },
    session,
  )
  return true
}

/** Return sold units to stock (refund, return, RTO). */
export async function restockUnits({ variantId, quantity, orderId, reason = 'restock', session }) {
  await Inventory.updateOne(
    { variantId },
    { $inc: { onHand: quantity } },
    withSession(session),
  )
  await record({ variantId, delta: quantity, reservedDelta: 0, reason, refId: orderId }, session)
}

/** Reserve every line of an order, rolling back on the first failure. */
export async function reserveOrderLines(lines, orderId) {
  const held = []
  for (const line of lines) {
    const ok = await reserveStock({
      variantId: line.variantId,
      quantity: line.quantity,
      orderId,
    })
    if (!ok) {
      for (const done of held) {
        await releaseStock({
          variantId: done.variantId,
          quantity: done.quantity,
          orderId,
          reason: 'reserve_rollback',
        })
      }
      throw new AppError(`Insufficient stock for ${line.name}`, 422, 'STOCK_INSUFFICIENT')
    }
    held.push(line)
  }
  return true
}

export async function releaseOrderLines(order, reason = 'release') {
  for (const item of order.items) {
    await releaseStock({
      variantId: item.variantId,
      quantity: item.quantity,
      orderId: order._id,
      reason,
    })
  }
}
