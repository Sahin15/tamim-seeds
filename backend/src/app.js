import 'dotenv/config'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import cookieParser from 'cookie-parser'
import rateLimit from 'express-rate-limit'
import { env } from './config/env.js'
import { dbIsHealthy } from './config/db.js'
import { errorHandler, notFound } from './middleware/error.js'
import { authRouter } from './modules/auth/auth.routes.js'
import { categoriesRouter, adminCategoriesRouter } from './modules/categories/category.routes.js'
import {
  productsRouter,
  adminProductsRouter,
  adminInventoryRouter,
} from './modules/products/product.routes.js'
import { cartRouter } from './modules/cart/cart.routes.js'
import { addressesRouter } from './modules/addresses/address.routes.js'
import { wishlistRouter } from './modules/wishlist/wishlist.routes.js'
import {
  ordersRouter,
  paymentsRouter,
  trackRouter,
  adminOrdersRouter,
} from './modules/orders/order.routes.js'
import {
  contentRouter,
  reviewsRouter,
  notificationsRouter,
  adminContentRouter,
} from './modules/content/content.routes.js'
import { landingRouter, adminLandingRouter } from './modules/landing/landing.routes.js'
import {
  shippingRouter,
  adminShippingRouter,
  shippingWebhookRouter,
} from './modules/shipping/shipping.routes.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const limiter = (max, windowMs = 60_000) =>
  rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false })

export function createApp() {
  const app = express()
  app.set('trust proxy', 1)

  const allowedOrigins = [...new Set([env.CLIENT_URL, env.ADMIN_URL].filter(Boolean))]
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
    }),
  )
  app.use(
    morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev', {
      skip: (_req, res) => env.NODE_ENV !== 'production' && res.statusCode < 400,
    }),
  )
  app.use(cookieParser())

  // The webhook signature is computed over the exact bytes Razorpay sent, so
  // this route must see the raw body — it has to be mounted before express.json.
  app.use(
    '/api/v1/payments/webhook',
    limiter(60),
    express.raw({ type: '*/*', limit: '200kb' }),
  )

  app.use(express.json({ limit: '200kb' }))
  app.use('/demo', express.static(path.join(__dirname, '../public/demo'), { maxAge: '1d' }))

  app.get('/api/health', (req, res) => {
    const healthy = dbIsHealthy()
    res.status(healthy ? 200 : 503).json({
      data: {
        status: healthy ? 'ok' : 'degraded',
        db: healthy ? 'up' : 'down',
        timestamp: new Date().toISOString(),
      },
    })
  })

  // Baseline ceiling for every API caller, then tighter caps on the routes that
  // are enumerable, spammable, or guessable.
  app.use('/api/v1', limiter(300))
  app.use('/api/v1/auth/login', limiter(20))
  app.use('/api/v1/auth/admin/login', limiter(10))
  app.use('/api/v1/auth/register', limiter(10))
  app.use('/api/v1/auth/forgot-password', limiter(5))
  app.use('/api/v1/auth/reset-password', limiter(8))
  app.use('/api/v1/auth/refresh', limiter(30))
  app.use('/api/v1/track-order', limiter(5))
  app.use('/api/v1/contact', limiter(3))
  app.use('/api/v1/cart/coupon', limiter(10))
  app.use('/api/v1/payments/verify', limiter(20))
  app.use('/api/v1/reviews', limiter(10))
  app.use('/api/v1/shipping/webhook', limiter(60))
  app.use('/api/v1/shipping/serviceability', limiter(60))

  const api = express.Router()
  api.use('/auth', authRouter)
  api.use('/categories', categoriesRouter)
  api.use('/products', productsRouter)
  api.use('/search', productsRouter)
  api.use('/cart', cartRouter)
  api.use('/me/addresses', addressesRouter)
  api.use('/wishlist', wishlistRouter)
  api.use('/shipping/webhook', shippingWebhookRouter)
  api.use('/shipping', shippingRouter)
  api.use('/orders', ordersRouter)
  api.use('/payments', paymentsRouter)
  api.use('/track-order', trackRouter)
  api.use('/reviews', reviewsRouter)
  api.use('/notifications', notificationsRouter)
  api.use('/', contentRouter)
  api.use('/landing-page', landingRouter)

  // Specific /admin/* routers must stay above the catch-all adminContentRouter.
  api.use('/admin/categories', adminCategoriesRouter)
  api.use('/admin/products', adminProductsRouter)
  api.use('/admin/inventory', adminInventoryRouter)
  api.use('/admin/orders', adminOrdersRouter)
  api.use('/admin/shipping', adminShippingRouter)
  api.use('/admin/landing-page', adminLandingRouter)
  api.use('/admin', adminContentRouter)

  app.use('/api/v1', api)
  app.use(notFound)
  app.use(errorHandler)
  return app
}
