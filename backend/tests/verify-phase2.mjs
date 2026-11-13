/**
 * Phase 2 verification against a running API.
 *
 *   node tests/verify-phase2.mjs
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
  return { status: res.status, json, code: json?.error?.code, headers: res.headers }
}

async function run() {
  const products = await api('/products?limit=1')
  const variantId = products.json?.data?.[0]?.defaultVariant?.id
  check('Found a test variant', Boolean(variantId), variantId || 'none')
  if (!variantId) process.exit(1)

  const quote = await api('/cart/quote', {
    method: 'POST',
    body: { items: [{ variantId, quantity: 1 }], couponCode: 'NOPE42' },
  })
  check(
    'Guest quote returns pricing and couponError',
    quote.status === 200 &&
      typeof quote.json?.data?.pricing?.totalPaise === 'number' &&
      Boolean(quote.json?.data?.couponError),
    `status=${quote.status} error=${quote.json?.data?.couponError}`,
  )

  const guest = {
    guestEmail: `guest_${Date.now()}@tamimseeds.test`,
    guestPhone: '9876543210',
    address: {
      fullName: 'Guest Farmer',
      phone: '9876543210',
      line1: '9 Guest Lane',
      city: 'Nashik',
      state: 'Maharashtra',
      pincode: '422001',
    },
    items: [{ variantId, quantity: 1 }],
  }

  const badPin = await api('/orders', {
    method: 'POST',
    body: { ...guest, address: { ...guest.address, pincode: '12' } },
  })
  check('Guest checkout rejects a bad PIN', badPin.status === 400, `status=${badPin.status}`)

  const key = `idem_${Date.now()}`
  const first = await api('/orders', {
    method: 'POST',
    body: guest,
    headers: { 'Idempotency-Key': key },
  })
  const second = await api('/orders', {
    method: 'POST',
    body: guest,
    headers: { 'Idempotency-Key': key },
  })
  check(
    'Guest checkout creates a real mock Razorpay order id',
    first.status === 201 &&
      first.json?.data?.payment?.mock === true &&
      String(first.json?.data?.payment?.orderId || '').startsWith('mock_order_'),
    `status=${first.status} rzp=${first.json?.data?.payment?.orderId}`,
  )
  check(
    'Idempotency-Key returns the same order',
    second.status === 201 &&
      second.json?.data?.order?.id === first.json?.data?.order?.id,
    `first=${first.json?.data?.order?.id} second=${second.json?.data?.order?.id}`,
  )

  const verify = await api('/payments/verify', {
    method: 'POST',
    body: { orderId: first.json.data.order.id, guestEmail: guest.guestEmail },
  })
  check(
    'Guest mock payment can be verified',
    verify.status === 200 && verify.json?.data?.status === 'paid',
    `status=${verify.status} order=${verify.json?.data?.status}`,
  )

  const claim = await api(`/orders/${first.json.data.order.id}/claim`, {
    method: 'POST',
    body: {
      guestEmail: guest.guestEmail,
      password: 'Guest@12345',
      name: 'Guest Farmer',
    },
  })
  check(
    'Guest can convert the order into an account',
    claim.status === 201 && Boolean(claim.json?.data?.accessToken),
    `status=${claim.status}`,
  )

  const forgotUnknown = await api('/auth/forgot-password', {
    method: 'POST',
    body: { email: 'nobody@tamimseeds.test' },
  })
  check(
    'Forgot-password does not reveal whether the email exists',
    forgotUnknown.status === 200 && forgotUnknown.json?.data?.sent === true,
    `status=${forgotUnknown.status}`,
  )

  const customer = await api('/auth/register', {
    method: 'POST',
    body: {
      name: 'Reset User',
      email: `reset_${Date.now()}@tamimseeds.test`,
      phone: '9876543210',
      password: 'OldPass@123',
    },
  })
  const forgot = await api('/auth/forgot-password', {
    method: 'POST',
    body: { email: customer.json.data.user.email },
  })
  check('Forgot-password succeeds for a real account', forgot.status === 200, `status=${forgot.status}`)

  const badReset = await api('/auth/reset-password', {
    method: 'POST',
    body: { token: 'a'.repeat(32), password: 'NewPass@123' },
  })
  check(
    'Reset-password rejects an invalid token',
    badReset.status === 400 && badReset.code === 'RESET_INVALID',
    `status=${badReset.status} code=${badReset.code}`,
  )

  const authed = await api('/orders', {
    method: 'POST',
    token: customer.json.data.accessToken,
    body: {
      address: guest.address,
      items: [{ variantId, quantity: 1 }],
    },
  })
  check(
    'Logged-in checkout still works with an inline address',
    authed.status === 201 && Boolean(authed.json?.data?.payment?.orderId),
    `status=${authed.status}`,
  )

  const failed = results.filter((r) => !r.passed)
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
  process.exit(failed.length ? 1 : 0)
}

run().catch((err) => {
  console.error('Verification crashed:', err)
  process.exit(1)
})
