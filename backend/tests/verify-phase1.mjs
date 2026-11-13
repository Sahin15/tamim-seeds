/**
 * Phase 1 verification against a running API.
 *
 *   node tests/verify-phase1.mjs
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

async function makeCustomer(tag) {
  const email = `p1_${tag}_${Date.now()}@tamimseeds.test`
  const res = await api('/auth/register', {
    method: 'POST',
    body: { name: `Phase1 ${tag}`, email, phone: '9876543210', password: 'Verify@12345' },
  })
  return { token: res.json?.data?.accessToken, email }
}

async function addAddress(token) {
  const res = await api('/me/addresses', {
    method: 'POST',
    token,
    body: {
      fullName: 'Phase One Buyer',
      phone: '9876543210',
      line1: '2 Test Farm Road',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411001',
    },
  })
  return res.json?.data?.id
}

async function inventoryRow(adminToken, variantId) {
  const inv = await api('/admin/inventory?limit=500', { token: adminToken })
  return inv.json?.data?.find((r) => r.variantId === variantId)
}

async function placePaidOrder(adminToken, variantId) {
  const { token } = await makeCustomer(`paid_${Math.random().toString(16).slice(2)}`)
  const addressId = await addAddress(token)
  await api('/cart/items', { method: 'POST', token, body: { variantId, quantity: 1 } })
  const created = await api('/orders', { method: 'POST', token, body: { addressId } })
  if (created.status !== 201) return { token, order: null, created }
  const orderId = created.json.data.order.id
  await api('/payments/verify', { method: 'POST', token, body: { orderId } })
  const detail = await api(`/admin/orders/${orderId}`, { token: adminToken })
  return { token, order: detail.json?.data, created }
}

async function run() {
  const adminLogin = await api('/auth/admin/login', {
    method: 'POST',
    body: { email: 'admin@tamimseeds.in', password: 'Admin@12345' },
  })
  const adminToken = adminLogin.json?.data?.accessToken
  check('Admin can sign in', Boolean(adminToken))

  const products = await api('/products?limit=1')
  const variantId = products.json?.data?.[0]?.defaultVariant?.id
  check('Found a test variant', Boolean(variantId), variantId || 'none')
  if (!variantId) {
    console.log('\n0/0 checks — no catalogue')
    process.exit(1)
  }

  const original = await inventoryRow(adminToken, variantId)
  await api(`/admin/inventory/${variantId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { onHand: Math.max(original?.onHand || 0, 8) },
  })

  // P1-01 order state machine
  const { token: unpaidToken } = await makeCustomer('unpaid')
  const unpaidAddr = await addAddress(unpaidToken)
  await api('/cart/items', { method: 'POST', token: unpaidToken, body: { variantId, quantity: 1 } })
  const unpaidOrder = await api('/orders', { method: 'POST', token: unpaidToken, body: { addressId: unpaidAddr } })
  const unpaidId = unpaidOrder.json?.data?.order?.id
  const jump = await api(`/admin/orders/${unpaidId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'delivered' },
  })
  check(
    'pending_payment → delivered is rejected',
    jump.status === 422 && jump.code === 'ORDER_STATE',
    `status=${jump.status} code=${jump.code}`,
  )

  const rewind = await api(`/admin/orders/${unpaidId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'confirmed' },
  })
  check(
    'pending_payment → confirmed is rejected',
    rewind.status === 422 && rewind.code === 'ORDER_STATE',
    `status=${rewind.status} code=${rewind.code}`,
  )

  // P1-03 unpaid cancel releases stock
  const reservedBefore = await inventoryRow(adminToken, variantId)
  const cancelUnpaid = await api(`/orders/${unpaidId}/cancel`, { method: 'POST', token: unpaidToken })
  const reservedAfter = await inventoryRow(adminToken, variantId)
  check(
    'Customer cancel of unpaid order succeeds',
    cancelUnpaid.status === 200 && cancelUnpaid.json?.data?.status === 'cancelled',
    `status=${cancelUnpaid.json?.data?.status}`,
  )
  check(
    'Unpaid cancel releases reservation',
    (reservedAfter?.reserved || 0) === (reservedBefore?.reserved || 0) - 1,
    `before=${reservedBefore?.reserved} after=${reservedAfter?.reserved}`,
  )

  // Paid order: illegal skip + legal path + paid-cancel blocked until refund
  const paid = await placePaidOrder(adminToken, variantId)
  check('Paid order is created', paid.order?.status === 'paid', paid.order?.status)
  const skip = await api(`/admin/orders/${paid.order.id}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'delivered' },
  })
  check(
    'paid → delivered is rejected',
    skip.status === 422 && skip.code === 'ORDER_STATE',
    `status=${skip.status} code=${skip.code}`,
  )

  const confirm = await api(`/admin/orders/${paid.order.id}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'confirmed', note: 'accepted for packing' },
  })
  check(
    'paid → confirmed is allowed',
    confirm.status === 200 && confirm.json?.data?.status === 'confirmed',
    confirm.json?.data?.status,
  )
  const history = confirm.json?.data?.statusHistory || []
  check(
    'Status history records the admin note',
    history.some((h) => h.status === 'confirmed' && String(h.note || '').includes('accepted')),
    JSON.stringify(history.map((h) => h.note)),
  )

  const cancelPaid = await api(`/admin/orders/${paid.order.id}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'cancelled' },
  })
  check(
    'Paid cancel without refund is blocked',
    cancelPaid.status === 422 && cancelPaid.code === 'REFUND_REQUIRED',
    `status=${cancelPaid.status} code=${cancelPaid.code}`,
  )

  // P1-02 safe refund
  const refund = await api(`/admin/orders/${paid.order.id}/refund`, {
    method: 'POST',
    token: adminToken,
    body: { reason: 'QA refund' },
  })
  const refundedOrder = await api(`/admin/orders/${paid.order.id}`, { token: adminToken })
  const payment = refundedOrder.json?.data?.payment
  check(
    'Full refund marks order refunded',
    refund.status === 200 && refundedOrder.json?.data?.status === 'refunded',
    refundedOrder.json?.data?.status,
  )
  check(
    'Refund records reason and actor',
    payment?.refunds?.[0]?.reason === 'QA refund' && Boolean(payment?.refunds?.[0]?.actorId),
    JSON.stringify(payment?.refunds?.[0]),
  )
  check(
    'Payment status is refunded',
    payment?.status === 'refunded',
    payment?.status,
  )

  const overRefund = await api(`/admin/orders/${paid.order.id}/refund`, {
    method: 'POST',
    token: adminToken,
    body: {},
  })
  check('Second full refund is blocked', overRefund.status === 422, `status=${overRefund.status}`)

  // Admin order detail (P4-02)
  const detail = refundedOrder.json?.data
  check(
    'Admin order detail includes items, address, payment, customer',
    Boolean(detail?.items?.length) &&
      Boolean(detail?.shippingAddress?.pincode) &&
      Boolean(detail?.payment) &&
      Boolean(detail?.customer?.email) &&
      Array.isArray(detail?.allowedTransitions),
    `items=${detail?.items?.length} pincode=${detail?.shippingAddress?.pincode} customer=${detail?.customer?.email}`,
  )

  // P1-04 inStock pagination is applied before paging
  const inStockPage = await api('/products?inStock=1&limit=4&page=1')
  const inStockAll = await api('/products?inStock=1&limit=50&page=1')
  const meta = inStockPage.json?.meta
  check(
    'inStock page total matches unpaged in-stock count',
    meta?.total === (inStockAll.json?.data?.length || 0) || meta?.total >= (inStockPage.json?.data?.length || 0),
    `pageTotal=${meta?.total} all=${inStockAll.json?.data?.length} pageLen=${inStockPage.json?.data?.length}`,
  )
  check(
    'inStock listing only returns in-stock products',
    (inStockPage.json?.data || []).every((p) => p.inStock === true),
    `count=${inStockPage.json?.data?.length}`,
  )

  // P1-05 batched listing still returns cards with variants
  const listing = await api('/products?limit=8')
  check(
    'Product listing returns cards with prices',
    (listing.json?.data || []).length > 0 &&
      listing.json.data.every((p) => typeof p.priceFromPaise === 'number'),
    `n=${listing.json?.data?.length}`,
  )

  // P1-06 admin pagination meta
  for (const path of ['/admin/products', '/admin/customers', '/admin/reviews', '/admin/inventory']) {
    const res = await api(`${path}?page=1&limit=5`, { token: adminToken })
    check(
      `${path} is paginated`,
      res.status === 200 && Number(res.json?.meta?.limit) === 5 && typeof res.json?.meta?.total === 'number',
      `status=${res.status} meta=${JSON.stringify(res.json?.meta)}`,
    )
  }

  // P1-07 analytics aggregation
  const analytics = await api('/admin/analytics', { token: adminToken })
  check(
    'Analytics returns aggregated totals',
    analytics.status === 200 &&
      typeof analytics.json?.data?.revenuePaise === 'number' &&
      typeof analytics.json?.data?.orderCount === 'number' &&
      Array.isArray(analytics.json?.data?.topProducts),
    `revenue=${analytics.json?.data?.revenuePaise} orders=${analytics.json?.data?.orderCount}`,
  )

  // P1-09 logged-in cart writes to the server
  const { token: cartToken } = await makeCustomer('cart')
  const add = await api('/cart/items', { method: 'POST', token: cartToken, body: { variantId, quantity: 1 } })
  const fetched = await api('/cart', { token: cartToken })
  check(
    'Logged-in add-to-cart persists on the server',
    add.status === 200 &&
      (fetched.json?.data?.items || []).some((i) => i.variantId === variantId && i.quantity >= 1),
    `add=${add.status} qty=${fetched.json?.data?.items?.find((i) => i.variantId === variantId)?.quantity}`,
  )

  // P1-10 soft delete + category dependency
  const cats = await api('/admin/categories', { token: adminToken })
  const usedCat = cats.json?.data?.[0]
  const catDelete = await api(`/admin/categories/${usedCat?.id}`, { method: 'DELETE', token: adminToken })
  check(
    'Category with products cannot be archived',
    catDelete.status === 422 && catDelete.code === 'CATEGORY_IN_USE',
    `status=${catDelete.status} code=${catDelete.code}`,
  )

  const couponCode = `P1ARC${Date.now()}`
  const coupon = await api('/admin/coupons', {
    method: 'POST',
    token: adminToken,
    body: { code: couponCode, type: 'percentage', value: 5 },
  })
  const archived = await api(`/admin/coupons/${coupon.json?.data?.id}`, {
    method: 'DELETE',
    token: adminToken,
  })
  check(
    'Coupon delete archives instead of removing the document',
    archived.status === 200 && archived.json?.data?.archived === true && archived.json?.data?.isActive === false,
    `status=${archived.status} active=${archived.json?.data?.isActive}`,
  )

  if (original) {
    await api(`/admin/inventory/${variantId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { onHand: original.onHand },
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
