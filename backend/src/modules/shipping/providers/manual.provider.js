export const manualProvider = {
  name: 'manual',

  async checkServiceability() {
    return null
  },

  async quote() {
    return null
  },

  async createShipment(order, extras = {}) {
    const awb = extras.awb || `AWB${Date.now()}${String(order.orderNumber || '').slice(-4)}`
    const carrier = extras.carrier || 'Courier'
    return {
      provider: 'manual',
      carrier,
      awb,
      url: extras.url || `https://track.tamimseeds.in/${awb}`,
      status: 'created',
    }
  },

  async track() {
    return []
  },

  parseWebhook(body) {
    return {
      awb: body?.awb || body?.awb_code,
      status: body?.status,
      note: body?.note,
      raw: body,
    }
  },
}
