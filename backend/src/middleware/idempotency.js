import { IdempotencyKey } from '../modules/orders/idempotency.model.js'

export function idempotency({ ttlMs = 24 * 60 * 60 * 1000 } = {}) {
  return async function idempotencyMiddleware(req, res, next) {
    const key = req.get('Idempotency-Key') || req.get('idempotency-key')
    if (!key) return next()

    const scope = req.user?._id?.toString() || `guest:${req.body?.guestEmail || req.ip}`
    const existing = await IdempotencyKey.findOne({ key, scope })
    if (existing) {
      return res.status(existing.statusCode).json(existing.response)
    }

    const originalJson = res.json.bind(res)
    res.json = (body) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        IdempotencyKey.create({
          key,
          scope,
          statusCode: res.statusCode,
          response: body,
          expiresAt: new Date(Date.now() + ttlMs),
        }).catch(() => {})
      }
      return originalJson(body)
    }
    return next()
  }
}
