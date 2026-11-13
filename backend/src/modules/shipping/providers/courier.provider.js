import { AppError } from '../../../utils/api.js'
import { env } from '../../../config/env.js'

/**
 * Placeholder for Shiprocket / Delhivery. The order layer never calls this
 * file directly — swap SHIPPING_PROVIDER=courier once credentials exist.
 */
export const courierProvider = {
  name: 'courier',

  async checkServiceability() {
    return null
  },

  async quote() {
    return null
  },

  async createShipment(order, extras = {}) {
    if (!env.SHIPPING_COURIER_TOKEN) {
      throw new AppError('Courier provider is not configured', 503, 'SHIPPING_NOT_CONFIGURED')
    }
    const awb = extras.awb || `CR${Date.now()}`
    return {
      provider: 'courier',
      carrier: extras.carrier || 'Shiprocket',
      awb,
      url: extras.url || `https://shiprocket.co/tracking/${awb}`,
      status: 'created',
    }
  },

  async track() {
    return []
  },

  parseWebhook(body) {
    return {
      awb: body?.awb || body?.awb_code || body?.shipment?.awb,
      status: body?.current_status || body?.status,
      note: body?.note || body?.scans?.[0]?.activity,
      raw: body,
    }
  },
}
