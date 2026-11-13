import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { AppError } from '../utils/api.js'
import { User } from '../modules/users/user.model.js'
import { ROLES } from '../config/constants.js'

export function signAccessToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES,
  })
}

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || ''
    const token = header.startsWith('Bearer ') ? header.slice(7) : null
    if (!token) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED')

    const payload = jwt.verify(token, env.JWT_SECRET)
    const user = await User.findById(payload.sub)
    if (!user || user.status !== 'active') {
      throw new AppError('Unauthorized', 401, 'UNAUTHORIZED')
    }
    req.user = user
    next()
  } catch (err) {
    if (err instanceof AppError) return next(err)
    next(new AppError('Unauthorized', 401, 'UNAUTHORIZED'))
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== ROLES.ADMIN) {
    return next(new AppError('Forbidden', 403, 'FORBIDDEN'))
  }
  next()
}

export function optionalAuth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return next()
  jwt.verify(token, env.JWT_SECRET, async (err, payload) => {
    try {
      if (!err && payload?.sub) {
        const user = await User.findById(payload.sub)
        if (user && user.status === 'active') req.user = user
      }
    } catch {
      // Optional auth must never fail the request.
    }
    next()
  })
}
