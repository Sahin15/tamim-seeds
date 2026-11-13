import crypto from 'crypto'
import { z } from 'zod'
import { Router } from 'express'
import { env } from '../../config/env.js'
import { ROLES } from '../../config/constants.js'
import { User } from '../users/user.model.js'
import { RefreshToken } from '../users/refreshToken.model.js'
import { PasswordReset } from './passwordReset.model.js'
import { sendMail } from '../mail/mailer.js'
import { AppError, asyncHandler, ok } from '../../utils/api.js'
import { validate } from '../../middleware/validate.js'
import { requireAuth, signAccessToken } from '../../middleware/auth.js'

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  phone: z.string().min(10).max(15).optional(),
  password: z.string().min(8).max(72),
})

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export async function issueRefresh(userId, res) {
  const raw = crypto.randomBytes(48).toString('hex')
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000)
  await RefreshToken.create({ userId, tokenHash: hashToken(raw), expiresAt })
  res.cookie('refreshToken', raw, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'strict' : 'lax',
    maxAge: env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
    path: '/api/v1/auth',
  })
}

async function loginUser(email, password, expectedRole) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash')
  if (!user) throw new AppError('Invalid credentials', 401, 'UNAUTHORIZED')
  if (user.status !== 'active') throw new AppError('Account blocked', 403, 'FORBIDDEN')
  if (expectedRole && user.role !== expectedRole) {
    throw new AppError('Invalid credentials', 401, 'UNAUTHORIZED')
  }
  const match = await user.comparePassword(password)
  if (!match) throw new AppError('Invalid credentials', 401, 'UNAUTHORIZED')
  user.lastLoginAt = new Date()
  await user.save()
  return user
}

export const authRouter = Router()

authRouter.post(
  '/register',
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const exists = await User.findOne({ email: req.body.email.toLowerCase() })
    if (exists) throw new AppError('Email already registered', 409, 'CONFLICT')
    const passwordHash = await User.hashPassword(req.body.password)
    const user = await User.create({
      name: req.body.name,
      email: req.body.email.toLowerCase(),
      phone: req.body.phone,
      passwordHash,
      role: ROLES.CUSTOMER,
    })
    const accessToken = signAccessToken(user)
    await issueRefresh(user._id, res)
    ok(res, { user: user.toSafeJSON(), accessToken }, 201)
  }),
)

authRouter.post(
  '/login',
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const user = await loginUser(req.body.email, req.body.password, ROLES.CUSTOMER)
    const accessToken = signAccessToken(user)
    await issueRefresh(user._id, res)
    ok(res, { user: user.toSafeJSON(), accessToken })
  }),
)

authRouter.post(
  '/admin/login',
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const user = await loginUser(req.body.email, req.body.password, ROLES.ADMIN)
    const accessToken = signAccessToken(user)
    await issueRefresh(user._id, res)
    ok(res, { user: user.toSafeJSON(), accessToken })
  }),
)

authRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const raw = req.cookies?.refreshToken
    if (!raw) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED')
    const stored = await RefreshToken.findOne({ tokenHash: hashToken(raw) })
    if (!stored || stored.expiresAt < new Date()) {
      throw new AppError('Unauthorized', 401, 'UNAUTHORIZED')
    }
    const user = await User.findById(stored.userId)
    if (!user || user.status !== 'active') throw new AppError('Unauthorized', 401, 'UNAUTHORIZED')
    await RefreshToken.deleteOne({ _id: stored._id })
    const accessToken = signAccessToken(user)
    await issueRefresh(user._id, res)
    ok(res, { user: user.toSafeJSON(), accessToken })
  }),
)

authRouter.post(
  '/logout',
  requireAuth,
  asyncHandler(async (req, res) => {
    const raw = req.cookies?.refreshToken
    if (raw) await RefreshToken.deleteOne({ tokenHash: hashToken(raw) })
    res.clearCookie('refreshToken', { path: '/api/v1/auth' })
    res.status(204).end()
  }),
)

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    ok(res, { user: req.user.toSafeJSON() })
  }),
)

authRouter.patch(
  '/me',
  requireAuth,
  validate(
    z.object({
      name: z.string().min(2).max(80).optional(),
      phone: z.string().min(10).max(15).optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    if (req.body.name) req.user.name = req.body.name
    if (req.body.phone) req.user.phone = req.body.phone
    await req.user.save()
    ok(res, { user: req.user.toSafeJSON() })
  }),
)

authRouter.post(
  '/forgot-password',
  validate(z.object({ email: z.string().email() })),
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ email: req.body.email.toLowerCase(), role: ROLES.CUSTOMER })
    if (user) {
      const raw = crypto.randomBytes(32).toString('hex')
      await PasswordReset.create({
        userId: user._id,
        tokenHash: hashToken(raw),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      })
      const resetUrl = `${env.CLIENT_URL}/reset-password?token=${raw}`
      await sendMail({
        to: user.email,
        subject: 'Reset your Tamim Seeds password',
        text: `Use this link within one hour to set a new password:\n${resetUrl}`,
        html: `<p>Use this link within one hour to set a new password:</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
      })
    }
    ok(res, { sent: true })
  }),
)

authRouter.post(
  '/reset-password',
  validate(
    z.object({
      token: z.string().min(20),
      password: z.string().min(8).max(72),
    }),
  ),
  asyncHandler(async (req, res) => {
    const stored = await PasswordReset.findOne({
      tokenHash: hashToken(req.body.token),
      usedAt: { $exists: false },
      expiresAt: { $gt: new Date() },
    })
    if (!stored) throw new AppError('Reset link is invalid or expired', 400, 'RESET_INVALID')
    const user = await User.findById(stored.userId).select('+passwordHash')
    if (!user) throw new AppError('Reset link is invalid or expired', 400, 'RESET_INVALID')
    user.passwordHash = await User.hashPassword(req.body.password)
    await user.save()
    stored.usedAt = new Date()
    await stored.save()
    await RefreshToken.deleteMany({ userId: user._id })
    ok(res, { reset: true })
  }),
)

authRouter.patch(
  '/me/password',
  requireAuth,
  validate(
    z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8).max(72),
    }),
  ),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id).select('+passwordHash')
    const match = await user.comparePassword(req.body.currentPassword)
    if (!match) throw new AppError('Current password incorrect', 400, 'VALIDATION_ERROR')
    user.passwordHash = await User.hashPassword(req.body.newPassword)
    await user.save()
    res.status(204).end()
  }),
)
