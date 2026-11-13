/**
 * Phase 3 verification against a running API.
 *
 *   node tests/verify-phase3.mjs
 */
const BASE = process.env.API_BASE || 'http://127.0.0.1:4000/api/v1'
const results = []

function check(name, passed, detail = '') {
  results.push({ name, passed, detail })
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

async function api(path, { method = 'GET', body, token, headers = {} } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  let json = null
  try {
    json = await res.json()
  } catch {}
  return { status: res.status, json, code: json?.error?.code }
}

const address = {
  fullName: 'Ship Tester',
  phone: '9876543210',
  line1: '12 Farm Road',
  city: 'Pune',
  state: 'Maharashtra',
  pincode: '411001',
}

async function run() {
  const products = await api('/products?limit=1')
  const variantId = products.json?.data?.[0]?.defaultVariant?.id
  check('Found a test variant', Boolean(variantId), variantId || 'none')
  if (!variantId) process.exit(1)

  const pune = await api('/shipping/serviceability/411001')
  check(
    'Pune PIN is serviceable with an EDD',
    pune.status === 200 && pune.json?.data?.serviceable === true && Number(pune.json?.data?.etdDays) > 0,
    `status=${pune.status} etd=${pune.json?.data?.etdDays} cod=${pune.json?.data?.codAvailable}`,
  )

  const blocked = await api('/shipping/serviceability/999999')
  check(
    '999999 is not serviceable',
    blocked.status === 200 && blocked.json?.data?.serviceable === false,
    `status=${blocked.status} serviceable=${blocked.json?.data?.serviceable}`,
  )

  const badQuote = await api('/cart/quote', {
    method: 'POST',
    body: { items: [{ variantId, quantity: 1 }], pincode: '999999' },
  })
  check(
    'Quote for an unserviceable PIN returns an error',
    badQuote.status === 200 && Boolean(badQuote.json?.data?.shipping?.error),
    `error=${badQuote.json?.data?.shipping?.error}`,
  )

  const denied = await api('/orders', {
    method: 'POST',
    body: {
      guestEmail: `noship_${Date.now()}@tamimseeds.test`,
      guestPhone: '9876543210',
      address: { ...address, pincode: '999999', city: 'Nowhere' },
      items: [{ variantId, quantity: 1 }],
    },
  })
  check(
    'Checkout rejects an unserviceable PIN',
    denied.status === 422 && denied.code === 'PIN_UNSERVICEABLE',
    `status=${denied.status} code=${denied.code}`,
  )

  const metro = await api('/cart/quote', {
    method: 'POST',
    body: { items: [{ variantId, quantity: 1 }], pincode: '411001' },
  })
  const remote = await api('/cart/quote', {
    method: 'POST',
    body: { items: [{ variantId, quantity: 1 }], pincode: '781001' },
  })
  check(
    'Weight/zone rating differs between metro and NE',
    metro.status === 200 &&
      remote.status === 200 &&
      metro.json?.data?.pricing?.shippingPaise !== remote.json?.data?.pricing?.shippingPaise,
    `pune=${metro.json?.data?.pricing?.shippingPaise} guwahati=${remote.json?.data?.pricing?.shippingPaise}`,
  )

  const codQuote = await api('/cart/quote', {
    method: 'POST',
    body: { items: [{ variantId, quantity: 1 }], pincode: '411001', paymentMethod: 'cod' },
  })
  check(
    'COD quote is eligible in Pune and adds a fee',
    codQuote.status === 200 &&
      codQuote.json?.data?.shipping?.codEligible === true &&
      (codQuote.json?.data?.pricing?.codFeePaise || 0) > 0,
    `eligible=${codQuote.json?.data?.shipping?.codEligible} fee=${codQuote.json?.data?.pricing?.codFeePaise}`,
  )

  const neCod = await api('/orders', {
    method: 'POST',
    body: {
      guestEmail: `necod_${Date.now()}@tamimseeds.test`,
      guestPhone: '9876543210',
      address: { ...address, pincode: '781001', city: 'Guwahati', state: 'Assam' },
      items: [{ variantId, quantity: 1 }],
      paymentMethod: 'cod',
    },
  })
  check(
    'COD is refused where the PIN does not allow it',
    neCod.status === 422 && neCod.code === 'COD_UNAVAILABLE',
    `status=${neCod.status} code=${neCod.code}`,
  )

  const guestEmail = `cod_${Date.now()}@tamimseeds.test`
  const codOrder = await api('/orders', {
    method: 'POST',
    body: {
      guestEmail,
      guestPhone: '9876543210',
      address,
      items: [{ variantId, quantity: 1 }],
      paymentMethod: 'cod',
    },
  })
  check(
    'COD checkout confirms without Razorpay',
    codOrder.status === 201 &&
      codOrder.json?.data?.order?.status === 'confirmed' &&
      codOrder.json?.data?.payment?.method === 'cod',
    `status=${codOrder.status} order=${codOrder.json?.data?.order?.status} pay=${codOrder.json?.data?.payment?.method}`,
  )

  const adminLogin = await api('/auth/admin/login', {
    method: 'POST',
    body: { email: 'admin@tamimseeds.in', password: 'Admin@12345' },
  })
  const adminToken = adminLogin.json?.data?.accessToken
  const orderId = codOrder.json?.data?.order?.id

  await api(`/admin/orders/${orderId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'packed' },
  })
  const shipped = await api(`/admin/orders/${orderId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'shipped' },
  })
  const awb = shipped.json?.data?.tracking?.awb
  check(
    'Marking shipped creates a real shipment AWB',
    shipped.status === 200 && Boolean(awb) && shipped.json?.data?.shipment?.awb === awb,
    `status=${shipped.status} awb=${awb} shipment=${shipped.json?.data?.shipment?.awb}`,
  )

  const ofd = await api('/shipping/webhook', {
    method: 'POST',
    headers: { 'x-shipping-secret': 'dev-shipping-secret' },
    body: { awb, status: 'out_for_delivery' },
  })
  const delivered = await api('/shipping/webhook', {
    method: 'POST',
    headers: { 'x-shipping-secret': 'dev-shipping-secret' },
    body: { awb, status: 'delivered' },
  })
  const after = await api(`/admin/orders/${orderId}`, { token: adminToken })
  check(
    'Shipment webhook moves the order to delivered',
    ofd.status === 200 &&
      delivered.status === 200 &&
      after.json?.data?.status === 'delivered' &&
      after.json?.data?.payment?.status === 'captured',
    `ofd=${ofd.status} delivered=${delivered.status} order=${after.json?.data?.status} pay=${after.json?.data?.payment?.status}`,
  )

  const unsigned = await api('/shipping/webhook', {
    method: 'POST',
    body: { awb, status: 'delivered' },
  })
  check(
    'Unsigned shipping webhook is rejected',
    unsigned.status === 400 || unsigned.status === 503,
    `status=${unsigned.status}`,
  )

  const rtoEmail = `rto_${Date.now()}@tamimseeds.test`
  const rtoOrder = await api('/orders', {
    method: 'POST',
    body: {
      guestEmail: rtoEmail,
      guestPhone: '9876543210',
      address,
      items: [{ variantId, quantity: 1 }],
      paymentMethod: 'cod',
    },
  })
  const rtoId = rtoOrder.json?.data?.order?.id
  await api(`/admin/orders/${rtoId}/status`, { method: 'PATCH', token: adminToken, body: { status: 'packed' } })
  const rtoShip = await api(`/admin/orders/${rtoId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'shipped' },
  })
  const rtoAwb = rtoShip.json?.data?.tracking?.awb
  await api('/shipping/webhook', {
    method: 'POST',
    headers: { 'x-shipping-secret': 'dev-shipping-secret' },
    body: { awb: rtoAwb, status: 'ndr' },
  })
  await api('/shipping/webhook', {
    method: 'POST',
    headers: { 'x-shipping-secret': 'dev-shipping-secret' },
    body: { awb: rtoAwb, status: 'rto_initiated' },
  })
  const rtoAfter = await api(`/admin/orders/${rtoId}`, { token: adminToken })
  check(
    'NDR then RTO restocks the order',
    rtoAfter.json?.data?.status === 'rto' && Boolean(rtoAfter.json?.data?.restockedAt),
    `status=${rtoAfter.json?.data?.status} restocked=${rtoAfter.json?.data?.restockedAt}`,
  )

  const imported = await api('/admin/shipping/serviceability/import', {
    method: 'POST',
    token: adminToken,
    body: { csv: 'pincode,serviceable,codAvailable,zone,etdDays,city,state\n123456,1,0,rest,6,Testville,Test' },
  })
  const looked = await api('/shipping/serviceability/123456')
  check(
    'Admin CSV import upserts a pincode',
    imported.status === 200 && looked.json?.data?.pincode === '123456' && looked.json?.data?.codAvailable === false,
    `upserted=${imported.json?.data?.upserted} cod=${looked.json?.data?.codAvailable}`,
  )

  const prepaid = await api('/orders', {
    method: 'POST',
    body: {
      guestEmail: `prepay_${Date.now()}@tamimseeds.test`,
      guestPhone: '9876543210',
      address,
      items: [{ variantId, quantity: 1 }],
    },
  })
  check(
    'Prepaid checkout still creates a mock Razorpay order',
    prepaid.status === 201 &&
      prepaid.json?.data?.order?.status === 'pending_payment' &&
      String(prepaid.json?.data?.payment?.orderId || '').startsWith('mock_order_'),
    `status=${prepaid.status} rzp=${prepaid.json?.data?.payment?.orderId}`,
  )

  const failed = results.filter((r) => !r.passed)
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
  process.exit(failed.length ? 1 : 0)
}

run().catch((err) => {
  console.error('Verification crashed:', err)
  process.exit(1)
})
