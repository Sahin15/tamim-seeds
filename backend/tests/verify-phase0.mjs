/**
 * Phase 0 verification. Read-mostly: it creates two throwaway customers and
 * places orders against the in-memory dev database.
 *
 *   node tests/verify-phase0.mjs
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
  return { status: res.status, json }
}

async function makeCustomer(tag) {
  const email = `verify_${tag}_${Date.now()}@tamimseeds.test`
  const res = await api('/auth/register', {
    method: 'POST',
    body: { name: `Verify ${tag}`, email, phone: '9876543210', password: 'Verify@12345' },
  })
  return res.json?.data?.accessToken
}

async function addAddress(token) {
  const res = await api('/me/addresses', {
    method: 'POST',
    token,
    body: {
      fullName: 'Verify Buyer',
      phone: '9876543210',
      line1: '1 Test Farm Road',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411001',
    },
  })
  return res.json?.data?.id
}

async function run() {
  // 1. Health probe reflects real DB state
  const health = await fetch('http://127.0.0.1:4000/api/health').then((r) => r.json())
  check('Health check reports DB status', health.data.db === 'up', `db=${health.data.db}`)

  // 2. Webhook rejects an unsigned request (previously marked orders paid)
  const forged = await fetch(`${BASE}/payments/webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      event: 'payment.captured',
      payload: { payment: { entity: { order_id: 'rzp_pending_forged', id: 'x' } } },
    }),
  })
  check(
    'Unsigned webhook is rejected',
    forged.status === 400 || forged.status === 503,
    `status=${forged.status}`,
  )

  // 3. Admin writes are validated
  const adminLogin = await api('/auth/admin/login', {
    method: 'POST',
    body: { email: 'admin@tamimseeds.in', password: 'Admin@12345' },
  })
  const adminToken = adminLogin.json?.data?.accessToken
  const badCoupon = await api('/admin/coupons', {
    method: 'POST',
    token: adminToken,
    body: { code: 'BADPCT', type: 'percentage', value: 500, usedCount: 9999 },
  })
  check('Admin rejects >100% coupon', badCoupon.status === 400, `status=${badCoupon.status}`)

  const injected = await api('/admin/coupons', {
    method: 'POST',
    token: adminToken,
    body: { code: `VERIFY${Date.now()}`, type: 'percentage', value: 5, usedCount: 9999 },
  })
  check(
    'usedCount cannot be injected',
    (injected.json?.data?.usedCount ?? 0) === 0,
    `usedCount=${injected.json?.data?.usedCount}`,
  )

  // 4. Pick a single-unit variant to force the oversell race
  const products = await api('/products?limit=1')
  const product = products.json?.data?.[0]
  const variantId = product?.defaultVariant?.id
  if (!variantId) return check('Found a test variant', false)

  const inv = await api('/admin/inventory?limit=500', { token: adminToken })
  const row = inv.json?.data?.find((r) => r.variantId === variantId)
  await api(`/admin/inventory/${variantId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { onHand: 1, reserved: 0 },
  })

  const [tokenA, tokenB] = await Promise.all([makeCustomer('a'), makeCustomer('b')])
  const [addrA, addrB] = await Promise.all([addAddress(tokenA), addAddress(tokenB)])

  const cartA = await api('/cart/items', { method: 'POST', token: tokenA, body: { variantId, quantity: 1 } })
  const cartB = await api('/cart/items', { method: 'POST', token: tokenB, body: { variantId, quantity: 1 } })
  check(
    'Both shoppers can hold the last unit in cart',
    cartA.status === 200 && cartB.status === 200,
    `cartA=${cartA.status} cartB=${cartB.status}`,
  )

  const [orderA, orderB] = await Promise.all([
    api('/orders', { method: 'POST', token: tokenA, body: { addressId: addrA } }),
    api('/orders', { method: 'POST', token: tokenB, body: { addressId: addrB } }),
  ])
  const created = [orderA, orderB].filter((o) => o.status === 201)
  const rejected = [orderA, orderB].filter((o) => o.status === 422)
  check(
    'Concurrent checkout for last unit: exactly one order',
    created.length === 1 && rejected.length === 1,
    `created=${created.length} rejected=${rejected.length} a=${orderA.status}/${orderA.json?.error?.code || 'ok'} b=${orderB.status}/${orderB.json?.error?.code || 'ok'}`,
  )

  // 5. Reservation is actually held
  const invAfter = await api('/admin/inventory?limit=500', { token: adminToken })
  const rowAfter = invAfter.json?.data?.find((r) => r.variantId === variantId)
  check(
    'Stock is reserved while payment is pending',
    rowAfter?.reserved === 1 && rowAfter?.available === 0,
    `onHand=${rowAfter?.onHand} reserved=${rowAfter?.reserved} available=${rowAfter?.available}`,
  )

  // 6. Capture succeeds (transaction works on the replica set)
  const winner = created[0]
  if (!winner?.json?.data?.order?.id) {
    check('Payment capture succeeds (transaction works)', false, 'no winning order')
    const failedEarly = results.filter((r) => !r.passed)
    console.log(`\n${results.length - failedEarly.length}/${results.length} checks passed`)
    process.exit(1)
  }
  const winnerToken = winner === orderA ? tokenA : tokenB
  const verify = await api('/payments/verify', {
    method: 'POST',
    token: winnerToken,
    body: { orderId: winner.json.data.order.id },
  })
  check(
    'Payment capture succeeds (transaction works)',
    verify.status === 200 && verify.json?.data?.status === 'paid',
    `status=${verify.status} order=${verify.json?.data?.status}`,
  )

  const invPaid = await api('/admin/inventory?limit=500', { token: adminToken })
  const rowPaid = invPaid.json?.data?.find((r) => r.variantId === variantId)
  check(
    'Capture converts reservation into a sale',
    rowPaid?.onHand === 0 && rowPaid?.reserved === 0,
    `onHand=${rowPaid?.onHand} reserved=${rowPaid?.reserved}`,
  )

  // 7. Capture is idempotent
  const replay = await api('/payments/verify', {
    method: 'POST',
    token: winnerToken,
    body: { orderId: winner.json.data.order.id },
  })
  const invReplay = await api('/admin/inventory?limit=500', { token: adminToken })
  const rowReplay = invReplay.json?.data?.find((r) => r.variantId === variantId)
  check(
    'Replayed capture does not double-decrement',
    replay.status === 200 && rowReplay?.onHand === 0,
    `onHand=${rowReplay?.onHand}`,
  )

  // 8. Refund restocks
  const refund = await api(`/admin/orders/${winner.json.data.order.id}/refund`, {
    method: 'POST',
    token: adminToken,
    body: { reason: 'verification' },
  })
  const invRefund = await api('/admin/inventory?limit=500', { token: adminToken })
  const rowRefund = invRefund.json?.data?.find((r) => r.variantId === variantId)
  check(
    'Refund restocks inventory',
    refund.status === 200 && rowRefund?.onHand === 1,
    `status=${refund.status} onHand=${rowRefund?.onHand}`,
  )

  const overRefund = await api(`/admin/orders/${winner.json.data.order.id}/refund`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  check(
    'Second full refund is blocked',
    overRefund.status === 422,
    `status=${overRefund.status}`,
  )

  // 9. Track-order rejects a partial phone
  const orderNumber = winner.json.data.order.orderNumber
  const partial = await api('/track-order', {
    method: 'POST',
    body: { orderNumber, phone: '3210' },
  })
  check('Track-order rejects partial phone', partial.status !== 200, `status=${partial.status}`)

  // 10. Rate limiting is active
  const burst = await Promise.all(
    Array.from({ length: 12 }, () =>
      fetch(`${BASE}/track-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber: 'TS-NOPE', phone: '9999999999' }),
      }).then((r) => r.status),
    ),
  )
  check('Track-order is rate limited', burst.includes(429), `statuses=${[...new Set(burst)]}`)

  // restore original stock
  if (row) {
    await api(`/admin/inventory/${variantId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { onHand: row.onHand, reserved: row.reserved || 0 },
    })
  }

  const failed = results.filter((r) => !r.passed)
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
  process.exit(failed.length ? 1 : 0)
}

run().catch((err) => {
  console.error('Verification crashed:', err)
  process.exit(1)
})
