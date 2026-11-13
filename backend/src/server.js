import { performance } from 'node:perf_hooks'
import cron from 'node-cron'
import { createApp } from './app.js'
import { connectDb, disconnectDb } from './config/db.js'
import { env } from './config/env.js'
import { Order } from './modules/orders/order.model.js'
import { Notification } from './modules/notifications/notification.model.js'
import { releaseOrderLines } from './modules/inventory/inventory.service.js'
import { reconcilePendingPayments } from './modules/orders/order.routes.js'
import { seedIfEmpty } from './scripts/seedIfEmpty.js'

async function start() {
  const t0 = performance.now()
  const dbInfo = await connectDb()
  const seedInfo = await seedIfEmpty()

  const app = createApp()

  cron.schedule('*/5 * * * *', async () => {
    const captured = await reconcilePendingPayments()
    if (captured) console.log(`Reconciled ${captured} paid order(s)`)
  })

  cron.schedule('*/15 * * * *', async () => {
    await reconcilePendingPayments()
    const cutoff = new Date(Date.now() - 60 * 60 * 1000)
    const stale = await Order.find({ status: 'pending_payment', createdAt: { $lt: cutoff } })
    for (const order of stale) {
      order.status = 'cancelled'
      order.cancelledAt = new Date()
      order.cancelReason = 'Payment expired'
      order.statusHistory.push({ status: 'cancelled', at: new Date(), note: 'expired' })
      await order.save()
      await releaseOrderLines(order, 'expire_release')
      await Notification.create({
        userId: order.userId,
        channel: 'in_app',
        template: 'order_expired',
        title: 'Order expired',
        body: `Order ${order.orderNumber} was cancelled because payment was not completed.`,
        data: { orderId: order._id.toString() },
        status: 'sent',
      })
    }
    if (stale.length) console.log(`Expired ${stale.length} unpaid order(s)`)
  })

  const server = app.listen(env.PORT, '0.0.0.0', () => {
    const useColor = !process.env.NO_COLOR
    const fmt = (code, str) => (useColor ? `\x1b[${code}m${str}\x1b[0m` : str)
    const ms = performance.now() - t0
    const elapsed = ms < 1000 ? `${Math.round(ms)}ms` : `${(ms / 1000).toFixed(1)}s`
    const dbLabel =
      (dbInfo?.mode === 'in-memory' ? fmt('33', 'in-memory DB') : fmt('32', 'MongoDB')) +
      (seedInfo?.seeded ? fmt('2', ' (seeded)') : '')
    const payLabel = env.PAYMENT_MOCK ? fmt('33', 'mock payments') : fmt('32', 'Razorpay live')

    console.log(
      [
        '',
        `  ${fmt('1;32', '●')} ${fmt('1;97', 'TAMIM SEEDS')}  ${fmt('1;30;46', ' BACKEND API ')}  ${fmt('2', `ready in ${elapsed}`)}`,
        '',
        `  ${fmt('32', '➜')}  ${fmt('1', 'API     ')} ${fmt('96', `http://localhost:${env.PORT}/api/v1`)}`,
        `  ${fmt('32', '➜')}  ${fmt('1', 'Health  ')} ${fmt('36', `http://localhost:${env.PORT}/api/health`)}`,
        `  ${fmt('32', '➜')}  ${fmt('1', 'Status  ')} ${dbLabel}  ${fmt('2', '·')}  ${payLabel}`,
        '',
      ].join('\n'),
    )
  })

  const shutdown = async () => {
    server.close(async () => {
      await disconnectDb().catch(() => {})
      process.exit(0)
    })
  }
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
}

start().catch((err) => {
  console.error('Failed to start API', err)
  process.exit(1)
})
