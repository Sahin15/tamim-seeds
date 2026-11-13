import { Navigate, Outlet, Route, Routes, Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query'
import { Helmet } from 'react-helmet-async'
import { useState } from 'react'
import api, { useAdminAuth } from '@/admin/api'

const adminQueryClient = new QueryClient()

function formatInr(paise) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format((paise || 0) / 100)
}

function RequireAdmin() {
  const user = useAdminAuth((s) => s.user)
  const { pathname } = useLocation()
  if (!user || user.role !== 'admin') {
    if (pathname !== '/admin' && pathname !== '/admin/') {
      return <Navigate to="/admin" replace />
    }
    return <LoginPage />
  }
  return <Outlet />
}

function Shell() {
  const clearSession = useAdminAuth((s) => s.clearSession)
  const navigate = useNavigate()
  const [navOpen, setNavOpen] = useState(false)
  const links = [
    ['/admin', 'Dashboard'],
    ['/admin/products', 'Products'],
    ['/admin/categories', 'Categories'],
    ['/admin/inventory', 'Inventory'],
    ['/admin/orders', 'Orders'],
    ['/admin/shipping', 'Shipping'],
    ['/admin/customers', 'Customers'],
    ['/admin/coupons', 'Offers & Coupons'],
    ['/admin/banners', 'Banners'],
    ['/admin/reviews', 'Reviews'],
    ['/admin/blog', 'Blog'],
    ['/admin/crop-guides', 'Crop Guides'],
    ['/admin/testimonials', 'Testimonials'],
    ['/admin/landing-page', 'Ad Landing Page'],
    ['/admin/messages', 'Messages'],
    ['/admin/settings', 'Settings'],
  ]

  const Nav = (
    <>
      <p className="text-lg font-bold">Tamim Admin</p>
      <Link to="/" className="mt-1 block text-xs text-white/75 hover:text-white">
        ← Back to Storefront
      </Link>
      <nav className="mt-6 space-y-1 text-sm">
        {links.map(([to, label]) => (
          <Link
            key={to}
            to={to}
            className="block rounded px-3 py-2.5 hover:bg-white/10"
            onClick={() => setNavOpen(false)}
          >
            {label}
          </Link>
        ))}
      </nav>
      <button
        type="button"
        className="mt-8 text-sm text-gold"
        onClick={async () => {
          try {
            await api.post('/auth/logout')
          } catch {}
          clearSession()
          navigate('/admin')
        }}
      >
        Logout
      </button>
    </>
  )

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="hidden border-r border-line bg-forest p-4 text-white lg:block">{Nav}</aside>

      {navOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label="Close menu"
            onClick={() => setNavOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-[min(100%,18rem)] overflow-y-auto bg-forest p-4 text-white shadow-xl">
            <div className="mb-2 flex justify-end">
              <button type="button" className="px-2 py-1 text-sm" onClick={() => setNavOpen(false)}>
                Close
              </button>
            </div>
            {Nav}
          </aside>
        </div>
      ) : null}

      <div className="min-w-0">
        <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-line bg-white px-4 py-3 lg:hidden">
          <button
            type="button"
            className="rounded border border-line px-3 py-2 text-sm font-semibold"
            onClick={() => setNavOpen(true)}
          >
            Menu
          </button>
          <p className="font-bold text-forest">Tamim Admin</p>
        </header>
        <main className="overflow-x-auto p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

function LoginPage() {
  const setSession = useAdminAuth((s) => s.setSession)
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <form
        className="w-full max-w-md rounded-xl border border-line bg-white p-6"
        onSubmit={async (e) => {
          e.preventDefault()
          try {
            const { data } = await api.post('/auth/admin/login', { email, password })
            setSession(data.data.user, data.data.accessToken)
            navigate('/admin', { replace: true })
          } catch (err) {
            setError(err.response?.data?.error?.message || 'Login failed')
          }
        }}
      >
        <h1 className="text-2xl font-bold text-forest">Admin Login</h1>
        <input
          placeholder="Email"
          className="mt-4 min-h-11 w-full rounded border border-line px-3"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          type="password"
          placeholder="Password"
          className="mt-3 min-h-11 w-full rounded border border-line px-3"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
        <button type="submit" className="mt-4 w-full rounded bg-forest py-3 font-bold text-white">
          Sign in
        </button>
      </form>
    </div>
  )
}

function Dashboard() {
  const { data } = useQuery({
    queryKey: ['analytics'],
    queryFn: async () => (await api.get('/admin/analytics')).data.data,
  })
  return (
    <div>
      <h1 className="text-2xl font-bold text-forest">Dashboard</h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Revenue', formatInr(data?.revenuePaise)],
          ['Paid orders', data?.orderCount ?? '—'],
          ['New customers (30d)', data?.newCustomers ?? '—'],
          ['Low stock SKUs', data?.lowStock?.length ?? '—'],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-line bg-white p-4">
            <p className="text-sm text-ink-muted">{label}</p>
            <p className="mt-2 text-2xl font-bold">{value}</p>
          </div>
        ))}
      </div>
      <h2 className="mt-8 font-bold">Top products</h2>
      <ul className="mt-3 space-y-2">
        {(data?.topProducts || []).map((p) => (
          <li key={p.productId} className="rounded border border-line bg-white px-4 py-2 text-sm">
            {p.name} — {p.units} units
          </li>
        ))}
      </ul>
    </div>
  )
}

function ResourceTable({ title, queryKey, path, columns, createFields }) {
  const qc = useQueryClient()
  const { data = [] } = useQuery({
    queryKey: [queryKey],
    queryFn: async () => (await api.get(path)).data.data,
  })
  const [form, setForm] = useState({})

  return (
    <div>
      <h1 className="text-2xl font-bold text-forest">{title}</h1>
      {createFields ? (
        <form
          className="mt-4 grid gap-2 rounded-xl border border-line bg-white p-4 sm:grid-cols-2 md:grid-cols-3"
          onSubmit={async (e) => {
            e.preventDefault()
            await api.post(path, {
              ...form,
              ...(path.includes('blog') || path.includes('crop-guides')
                ? { isPublished: true, publishedAt: new Date().toISOString() }
                : {}),
              ...(path.includes('coupons')
                ? { code: String(form.code || '').toUpperCase(), isActive: true }
                : {}),
              ...(path.includes('testimonials') || path.includes('banners')
                ? { isActive: true }
                : {}),
              ...(path.includes('banners') && form.imageUrl
                ? { image: { url: form.imageUrl, alt: form.title || '' }, imageUrl: undefined }
                : {}),
            })
            setForm({})
            qc.invalidateQueries({ queryKey: [queryKey] })
          }}
        >
          {createFields.map((f) => (
            <input
              key={f.name}
              className="min-h-10 rounded border border-line px-2 text-sm"
              placeholder={f.label}
              value={form[f.name] || ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  [f.name]: f.type === 'number' ? Number(e.target.value) : e.target.value,
                })
              }
            />
          ))}
          <button type="submit" className="rounded bg-forest px-3 py-2 text-sm font-bold text-white">
            Create
          </button>
        </form>
      ) : null}
      <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white">
        <table className="min-w-[640px] w-full text-left text-sm">
          <thead className="border-b border-line bg-canvas">
            <tr>
              {columns.map((c) => (
                <th key={c.key} className="px-3 py-2 font-semibold">
                  {c.label}
                </th>
              ))}
              <th className="px-3 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr key={row.id} className="border-b border-line">
                {columns.map((c) => (
                  <td key={c.key} className="px-3 py-2">
                    {c.render ? c.render(row) : String(row[c.key] ?? '')}
                  </td>
                ))}
                <td className="px-3 py-2">
                  <button
                    type="button"
                    className="text-red-700"
                    onClick={async () => {
                      try {
                        await api.delete(`${path}/${row.id}`)
                        qc.invalidateQueries({ queryKey: [queryKey] })
                      } catch (err) {
                        window.alert(err.response?.data?.error?.message || 'Could not delete')
                      }
                    }}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function ProductsPage() {
  const qc = useQueryClient()
  const { data: products = [] } = useQuery({
    queryKey: ['admin-products'],
    queryFn: async () => (await api.get('/admin/products')).data.data,
  })
  const { data: categories = [] } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => (await api.get('/admin/categories')).data.data,
  })
  const [form, setForm] = useState({
    name: '',
    categoryId: '',
    cropType: '',
    shortDescription: '',
    attributeLine: '',
    imageUrl: '',
    sku: '',
    packLabel: '10 g',
    pricePaise: 10000,
    compareAtPaise: 12000,
    onHand: 100,
    badges: 'bestseller',
  })
  const [priceEdits, setPriceEdits] = useState({})

  return (
    <div>
      <h1 className="text-2xl font-bold text-forest">Products & pricing</h1>
      <p className="mt-1 text-sm text-ink-muted">Create products and edit variant prices inline.</p>
      <form
        className="mt-4 grid gap-2 rounded-xl border border-line bg-white p-4 sm:grid-cols-2 md:grid-cols-3"
        onSubmit={async (e) => {
          e.preventDefault()
          await api.post('/admin/products', {
            name: form.name,
            categoryId: form.categoryId,
            cropType: form.cropType,
            shortDescription: form.shortDescription,
            attributeLine: form.attributeLine,
            images: form.imageUrl ? [{ url: form.imageUrl, isPrimary: true }] : [],
            badges: form.badges ? [form.badges] : [],
            isFeatured: true,
            isActive: true,
            variants: [
              {
                sku: form.sku,
                packLabel: form.packLabel,
                packQty: 10,
                pricePaise: Number(form.pricePaise),
                compareAtPaise: Number(form.compareAtPaise) || undefined,
                onHand: Number(form.onHand),
              },
            ],
          })
          setForm({
            name: '',
            categoryId: '',
            cropType: '',
            shortDescription: '',
            attributeLine: '',
            imageUrl: '',
            sku: '',
            packLabel: '10 g',
            pricePaise: 10000,
            compareAtPaise: 12000,
            onHand: 100,
            badges: 'bestseller',
          })
          qc.invalidateQueries({ queryKey: ['admin-products'] })
          qc.invalidateQueries({ queryKey: ['inventory'] })
        }}
      >
        <input className="min-h-10 rounded border px-2" placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <select className="min-h-10 rounded border px-2" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} required>
          <option value="">Category</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <input className="min-h-10 rounded border px-2" placeholder="Crop type" value={form.cropType} onChange={(e) => setForm({ ...form, cropType: e.target.value })} required />
        <input className="min-h-10 rounded border px-2" placeholder="Short description" value={form.shortDescription} onChange={(e) => setForm({ ...form, shortDescription: e.target.value })} />
        <input className="min-h-10 rounded border px-2" placeholder="Attribute line" value={form.attributeLine} onChange={(e) => setForm({ ...form, attributeLine: e.target.value })} />
        <input className="min-h-10 rounded border px-2" placeholder="Image URL" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} />
        <input className="min-h-10 rounded border px-2" placeholder="SKU" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} required />
        <input className="min-h-10 rounded border px-2" placeholder="Pack label" value={form.packLabel} onChange={(e) => setForm({ ...form, packLabel: e.target.value })} />
        <input className="min-h-10 rounded border px-2" placeholder="Price (paise)" type="number" value={form.pricePaise} onChange={(e) => setForm({ ...form, pricePaise: e.target.value })} />
        <input className="min-h-10 rounded border px-2" placeholder="Compare-at (paise)" type="number" value={form.compareAtPaise} onChange={(e) => setForm({ ...form, compareAtPaise: e.target.value })} />
        <input className="min-h-10 rounded border px-2" placeholder="Opening stock" type="number" value={form.onHand} onChange={(e) => setForm({ ...form, onHand: e.target.value })} />
        <input className="min-h-10 rounded border px-2" placeholder="Badge (bestseller|popular|new)" value={form.badges} onChange={(e) => setForm({ ...form, badges: e.target.value })} />
        <button type="submit" className="rounded bg-forest px-3 py-2 font-bold text-white">Create product</button>
      </form>

      <div className="mt-6 space-y-4">
        {products.map((p) => (
          <div key={p.id} className="rounded-xl border border-line bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-forest">{p.name}</p>
                <p className="text-sm text-ink-muted">{p.cropType} · {p.isActive ? 'Active' : 'Hidden'}</p>
              </div>
              <button
                type="button"
                className="rounded border px-3 py-1 text-xs font-semibold"
                onClick={async () => {
                  await api.patch(`/admin/products/${p.id}`, { isActive: !p.isActive })
                  qc.invalidateQueries({ queryKey: ['admin-products'] })
                }}
              >
                {p.isActive ? 'Deactivate' : 'Activate'}
              </button>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="min-w-[720px] w-full text-sm">
                <thead className="bg-canvas text-left">
                  <tr>
                    <th className="px-2 py-2">SKU</th>
                    <th className="px-2 py-2">Pack</th>
                    <th className="px-2 py-2">Price ₹</th>
                    <th className="px-2 py-2">MRP ₹</th>
                    <th className="px-2 py-2">Stock</th>
                    <th className="px-2 py-2">Save</th>
                  </tr>
                </thead>
                <tbody>
                  {(p.variants || []).map((v) => {
                    const edit = priceEdits[v.id] || {
                      pricePaise: v.pricePaise,
                      compareAtPaise: v.compareAtPaise || '',
                    }
                    return (
                      <tr key={v.id} className="border-t border-line">
                        <td className="px-2 py-2 font-mono text-xs">{v.sku}</td>
                        <td className="px-2 py-2">{v.packLabel}</td>
                        <td className="px-2 py-2">
                          <input
                            className="w-24 rounded border px-2 py-1"
                            type="number"
                            value={Math.round(Number(edit.pricePaise) / 100)}
                            onChange={(e) =>
                              setPriceEdits({
                                ...priceEdits,
                                [v.id]: { ...edit, pricePaise: Math.round(Number(e.target.value) * 100) },
                              })
                            }
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            className="w-24 rounded border px-2 py-1"
                            type="number"
                            value={edit.compareAtPaise ? Math.round(Number(edit.compareAtPaise) / 100) : ''}
                            onChange={(e) =>
                              setPriceEdits({
                                ...priceEdits,
                                [v.id]: {
                                  ...edit,
                                  compareAtPaise: e.target.value
                                    ? Math.round(Number(e.target.value) * 100)
                                    : '',
                                },
                              })
                            }
                          />
                        </td>
                        <td className="px-2 py-2">{v.available}/{v.onHand}</td>
                        <td className="px-2 py-2">
                          <button
                            type="button"
                            className="text-sm font-semibold text-leaf"
                            onClick={async () => {
                              await api.patch(`/admin/products/variants/${v.id}`, {
                                pricePaise: Number(edit.pricePaise),
                                compareAtPaise: edit.compareAtPaise
                                  ? Number(edit.compareAtPaise)
                                  : undefined,
                              })
                              qc.invalidateQueries({ queryKey: ['admin-products'] })
                              qc.invalidateQueries({ queryKey: ['inventory'] })
                            }}
                          >
                            Update price
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function OrdersPage() {
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const { data } = useQuery({
    queryKey: ['admin-orders', status, q, page],
    queryFn: async () =>
      (
        await api.get('/admin/orders', {
          params: { status: status || undefined, q: q || undefined, page, limit: 20 },
        })
      ).data,
  })
  const orders = data?.data || []
  const meta = data?.meta || { page: 1, totalPages: 1, total: 0 }

  return (
    <div>
      <h1 className="text-2xl font-bold text-forest">Orders</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        <input
          className="min-h-10 rounded border border-line px-3 text-sm"
          placeholder="Search order number"
          value={q}
          onChange={(e) => {
            setPage(1)
            setQ(e.target.value)
          }}
        />
        <select
          className="min-h-10 rounded border border-line px-3 text-sm"
          value={status}
          onChange={(e) => {
            setPage(1)
            setStatus(e.target.value)
          }}
        >
          <option value="">All statuses</option>
          {[
            'pending_payment',
            'paid',
            'confirmed',
            'packed',
            'shipped',
            'out_for_delivery',
            'delivered',
            'cancelled',
            'refunded',
            'returned',
          ].map((s) => (
            <option key={s} value={s}>
              {s.replaceAll('_', ' ')}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white">
        <table className="min-w-[720px] w-full text-left text-sm">
          <thead className="border-b border-line bg-canvas">
            <tr>
              <th className="px-3 py-2">Order</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Items</th>
              <th className="px-3 py-2">Total</th>
              <th className="px-3 py-2">Placed</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className="border-b border-line">
                <td className="px-3 py-2">
                  <Link to={`/admin/orders/${o.id}`} className="font-bold text-leaf">
                    {o.orderNumber}
                  </Link>
                </td>
                <td className="px-3 py-2 capitalize">{o.status.replaceAll('_', ' ')}</td>
                <td className="px-3 py-2">{o.itemCount ?? o.items?.length ?? 0}</td>
                <td className="px-3 py-2 font-semibold">{formatInr(o.pricing?.totalPaise)}</td>
                <td className="px-3 py-2 text-ink-muted">
                  {o.placedAt ? new Date(o.placedAt).toLocaleString('en-IN') : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center gap-3 text-sm">
        <button
          type="button"
          className="rounded border px-3 py-1 disabled:opacity-40"
          disabled={meta.page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
        >
          Previous
        </button>
        <span>
          Page {meta.page} of {meta.totalPages} · {meta.total} orders
        </span>
        <button
          type="button"
          className="rounded border px-3 py-1 disabled:opacity-40"
          disabled={meta.page >= meta.totalPages}
          onClick={() => setPage((p) => p + 1)}
        >
          Next
        </button>
      </div>
    </div>
  )
}

function OrderDetailPage() {
  const { id } = useParams()
  const qc = useQueryClient()
  const [error, setError] = useState('')
  const [refundAmount, setRefundAmount] = useState('')
  const [refundReason, setRefundReason] = useState('')
  const [note, setNote] = useState('')
  const { data, isLoading } = useQuery({
    queryKey: ['admin-order', id],
    queryFn: async () => (await api.get(`/admin/orders/${id}`)).data.data,
  })

  if (isLoading) return <p>Loading order…</p>
  if (!data) return <p>Order not found.</p>

  const remaining =
    (data.payment?.amountPaise || data.pricing?.totalPaise || 0) - (data.payment?.refundedPaise || 0)

  async function move(status) {
    try {
      setError('')
      await api.patch(`/admin/orders/${id}/status`, {
        status,
        note: note || undefined,
        tracking: undefined,
      })
      setNote('')
      qc.invalidateQueries({ queryKey: ['admin-order', id] })
      qc.invalidateQueries({ queryKey: ['admin-orders'] })
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Could not update status')
    }
  }

  async function refund() {
    try {
      setError('')
      await api.post(`/admin/orders/${id}/refund`, {
        amountPaise: refundAmount ? Math.round(Number(refundAmount) * 100) : undefined,
        reason: refundReason || undefined,
      })
      setRefundAmount('')
      setRefundReason('')
      qc.invalidateQueries({ queryKey: ['admin-order', id] })
      qc.invalidateQueries({ queryKey: ['admin-orders'] })
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Refund failed')
    }
  }

  const addr = data.shippingAddress || {}

  return (
    <div className="space-y-6">
      <div>
        <Link to="/admin/orders" className="text-sm font-semibold text-leaf">
          ← All orders
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-forest">{data.orderNumber}</h1>
        <p className="capitalize text-ink-muted">{data.status?.replaceAll('_', ' ')}</p>
      </div>
      {error ? <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-white p-4">
          <h2 className="font-bold">Customer</h2>
          <p className="mt-2 text-sm">{data.customer?.name || '—'}</p>
          <p className="text-sm text-ink-muted">{data.customer?.email}</p>
          <p className="text-sm text-ink-muted">{data.customer?.phone || addr.phone}</p>
        </section>
        <section className="rounded-xl border border-line bg-white p-4">
          <h2 className="font-bold">Ship to</h2>
          <p className="mt-2 text-sm">{addr.fullName}</p>
          <p className="text-sm text-ink-muted">
            {addr.line1}
            {addr.line2 ? `, ${addr.line2}` : ''}
          </p>
          <p className="text-sm text-ink-muted">
            {addr.city}, {addr.state} {addr.pincode}
          </p>
          <p className="text-sm text-ink-muted">{addr.phone}</p>
        </section>
      </div>

      <section className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="min-w-[640px] w-full text-left text-sm">
          <thead className="border-b border-line bg-canvas">
            <tr>
              <th className="px-3 py-2">Item</th>
              <th className="px-3 py-2">SKU</th>
              <th className="px-3 py-2">Qty</th>
              <th className="px-3 py-2">Line</th>
            </tr>
          </thead>
          <tbody>
            {(data.items || []).map((item, i) => (
              <tr key={`${item.variantId}-${i}`} className="border-b border-line">
                <td className="px-3 py-2">
                  <p className="font-semibold">{item.name}</p>
                  <p className="text-xs text-ink-muted">{item.packLabel}</p>
                </td>
                <td className="px-3 py-2">{item.sku || '—'}</td>
                <td className="px-3 py-2">{item.quantity}</td>
                <td className="px-3 py-2">{formatInr(item.lineTotalPaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="space-y-1 p-4 text-sm">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatInr(data.pricing?.subtotalPaise)}</span>
          </div>
          {data.pricing?.discountPaise ? (
            <div className="flex justify-between text-leaf">
              <span>Discount {data.pricing.couponCode ? `(${data.pricing.couponCode})` : ''}</span>
              <span>−{formatInr(data.pricing.discountPaise)}</span>
            </div>
          ) : null}
          <div className="flex justify-between">
            <span>Shipping</span>
            <span>{data.pricing?.shippingPaise ? formatInr(data.pricing.shippingPaise) : 'Free'}</span>
          </div>
          {data.pricing?.taxPaise ? (
            <div className="flex justify-between">
              <span>GST</span>
              <span>{formatInr(data.pricing.taxPaise)}</span>
            </div>
          ) : null}
          <div className="flex justify-between border-t border-line pt-2 font-bold">
            <span>Total</span>
            <span>{formatInr(data.pricing?.totalPaise)}</span>
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-white p-4">
          <h2 className="font-bold">Payment</h2>
          <p className="mt-2 text-sm capitalize">Status: {data.payment?.status || '—'}</p>
          <p className="text-sm">Captured: {formatInr(data.payment?.amountPaise)}</p>
          <p className="text-sm">Refunded: {formatInr(data.payment?.refundedPaise)}</p>
          <p className="text-sm">Remaining: {formatInr(remaining)}</p>
          {(data.payment?.refunds || []).map((r) => (
            <p key={r.refundId} className="mt-1 text-xs text-ink-muted">
              {formatInr(r.amountPaise)} · {r.reason || r.status}
            </p>
          ))}
          {remaining > 0 && data.paidAt ? (
            <div className="mt-3 grid gap-2">
              <input
                className="min-h-10 rounded border border-line px-3 text-sm"
                placeholder={`Amount in ₹ (blank = full ${Math.round(remaining / 100)})`}
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
              />
              <input
                className="min-h-10 rounded border border-line px-3 text-sm"
                placeholder="Reason"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
              />
              <button
                type="button"
                className="rounded border border-red-300 px-3 py-2 text-sm font-semibold text-red-700"
                onClick={refund}
              >
                Issue refund
              </button>
            </div>
          ) : null}
        </section>
        <section className="rounded-xl border border-line bg-white p-4">
          <h2 className="font-bold">Fulfilment</h2>
          <input
            className="mt-3 min-h-10 w-full rounded border border-line px-3 text-sm"
            placeholder="Note for this status change"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {(data.allowedTransitions || [])
              .filter((status) => !['refunded', 'partially_refunded'].includes(status))
              .map((status) => (
              <button
                key={status}
                type="button"
                className="rounded border border-line px-3 py-1 text-xs font-semibold capitalize"
                onClick={() => move(status)}
              >
                Mark {status.replaceAll('_', ' ')}
              </button>
            ))}
            {(data.allowedTransitions || []).filter((s) => !['refunded', 'partially_refunded'].includes(s))
              .length === 0 ? (
              <p className="text-sm text-ink-muted">No further status changes.</p>
            ) : null}
          </div>
          {data.shipment?.awb || data.tracking?.awb ? (
            <p className="mt-3 text-sm">
              Tracking: {data.shipment?.carrier || data.tracking?.carrier}{' '}
              {data.shipment?.awb || data.tracking?.awb}
              {data.shipment?.url ? (
                <>
                  {' '}
                  <a className="font-semibold text-leaf" href={data.shipment.url} target="_blank" rel="noreferrer">
                    Track
                  </a>
                </>
              ) : null}
            </p>
          ) : null}
          {data.paymentMethod === 'cod' ? (
            <p className="mt-2 text-xs font-semibold uppercase text-ink-muted">Cash on delivery</p>
          ) : null}
        </section>
      </div>

      <section className="rounded-xl border border-line bg-white p-4">
        <h2 className="font-bold">Timeline</h2>
        <ol className="mt-3 space-y-2 text-sm">
          {(data.statusHistory || []).map((h, i) => (
            <li key={`${h.status}-${i}`} className="flex justify-between gap-3 border-b border-line pb-2">
              <span className="capitalize font-semibold">{h.status?.replaceAll('_', ' ')}</span>
              <span className="text-ink-muted">
                {h.note ? `${h.note} · ` : ''}
                {h.at ? new Date(h.at).toLocaleString('en-IN') : ''}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}

function InventoryPage() {
  const qc = useQueryClient()
  const [lowOnly, setLowOnly] = useState(false)
  const { data = [] } = useQuery({
    queryKey: ['inventory', lowOnly],
    queryFn: async () =>
      (await api.get('/admin/inventory', { params: lowOnly ? { lowStock: '1' } : {} })).data.data,
  })
  const [edits, setEdits] = useState({})

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-forest">Inventory & stock</h1>
          <p className="text-sm text-ink-muted">Update on-hand qty and low-stock alerts.</p>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
          Low stock only
        </label>
      </div>
      <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white">
        <table className="min-w-[900px] w-full text-sm">
          <thead className="bg-canvas">
            <tr>
              <th className="px-3 py-2 text-left">Product</th>
              <th className="px-3 py-2 text-left">SKU</th>
              <th className="px-3 py-2 text-left">Pack</th>
              <th className="px-3 py-2 text-left">Price</th>
              <th className="px-3 py-2 text-left">On hand</th>
              <th className="px-3 py-2 text-left">Reserved</th>
              <th className="px-3 py-2 text-left">Available</th>
              <th className="px-3 py-2 text-left">Low at</th>
              <th className="px-3 py-2 text-left">Save</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => {
              const edit = edits[row.variantId] || {
                onHand: row.onHand,
                lowStockThreshold: row.lowStockThreshold,
              }
              const low = row.available <= row.lowStockThreshold
              return (
                <tr key={row.variantId} className={`border-t ${low ? 'bg-amber-50' : ''}`}>
                  <td className="px-3 py-2 font-semibold">{row.productName}</td>
                  <td className="px-3 py-2 font-mono text-xs">{row.sku}</td>
                  <td className="px-3 py-2">{row.packLabel}</td>
                  <td className="px-3 py-2">{formatInr(row.pricePaise)}</td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={0}
                      className="w-20 rounded border px-2 py-1"
                      value={edit.onHand}
                      onChange={(e) =>
                        setEdits({
                          ...edits,
                          [row.variantId]: { ...edit, onHand: Number(e.target.value) },
                        })
                      }
                    />
                  </td>
                  <td className="px-3 py-2">{row.reserved}</td>
                  <td className="px-3 py-2 font-bold">{row.available}</td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={0}
                      className="w-16 rounded border px-2 py-1"
                      value={edit.lowStockThreshold}
                      onChange={(e) =>
                        setEdits({
                          ...edits,
                          [row.variantId]: {
                            ...edit,
                            lowStockThreshold: Number(e.target.value),
                          },
                        })
                      }
                    />
                  </td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      className="font-semibold text-leaf"
                      onClick={async () => {
                        await api.patch(`/admin/inventory/${row.variantId}`, {
                          onHand: Number(edit.onHand),
                          lowStockThreshold: Number(edit.lowStockThreshold),
                        })
                        qc.invalidateQueries({ queryKey: ['inventory'] })
                        qc.invalidateQueries({ queryKey: ['admin-products'] })
                      }}
                    >
                      Save
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function CouponsPage() {
  const qc = useQueryClient()
  const { data = [] } = useQuery({
    queryKey: ['coupons'],
    queryFn: async () => (await api.get('/admin/coupons')).data.data,
  })
  const empty = {
    code: '',
    type: 'percentage',
    value: 10,
    minSubtotalPaise: 50000,
    maxDiscountPaise: 20000,
    usageLimit: 100,
    perUserLimit: 1,
    startsAt: '',
    endsAt: '',
    isActive: true,
  }
  const [form, setForm] = useState(empty)
  const [editingId, setEditingId] = useState(null)

  function toLocalInput(iso) {
    if (!iso) return ''
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ''
    const pad = (n) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
  }

  async function save(e) {
    e.preventDefault()
    const payload = {
      code: String(form.code || '').toUpperCase().trim(),
      type: form.type === 'fixed' ? 'fixed' : 'percentage',
      value: Number(form.value),
      minSubtotalPaise: Number(form.minSubtotalPaise) || 0,
      maxDiscountPaise: form.maxDiscountPaise ? Number(form.maxDiscountPaise) : undefined,
      usageLimit: form.usageLimit !== '' && form.usageLimit != null ? Number(form.usageLimit) : undefined,
      perUserLimit: Number(form.perUserLimit) || 1,
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : undefined,
      endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : undefined,
      isActive: Boolean(form.isActive),
    }
    if (editingId) await api.patch(`/admin/coupons/${editingId}`, payload)
    else await api.post('/admin/coupons', payload)
    setForm(empty)
    setEditingId(null)
    qc.invalidateQueries({ queryKey: ['coupons'] })
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-forest">Offers & coupons</h1>
      <p className="mt-1 text-sm text-ink-muted">
        Create timed discounts. Customers apply codes at cart/checkout.
      </p>
      <form
        className="mt-4 grid gap-2 rounded-xl border border-line bg-white p-4 sm:grid-cols-2 md:grid-cols-3"
        onSubmit={save}
      >
        <input className="min-h-10 rounded border px-2" placeholder="Code (e.g. TAMIM10)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
        <select className="min-h-10 rounded border px-2" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
          <option value="percentage">Percentage</option>
          <option value="fixed">Fixed (paise)</option>
        </select>
        <input className="min-h-10 rounded border px-2" type="number" placeholder={form.type === 'percentage' ? '% value' : 'Discount paise'} value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} required />
        <input className="min-h-10 rounded border px-2" type="number" placeholder="Min subtotal (paise)" value={form.minSubtotalPaise} onChange={(e) => setForm({ ...form, minSubtotalPaise: e.target.value })} />
        <input className="min-h-10 rounded border px-2" type="number" placeholder="Max discount (paise)" value={form.maxDiscountPaise} onChange={(e) => setForm({ ...form, maxDiscountPaise: e.target.value })} />
        <input className="min-h-10 rounded border px-2" type="number" placeholder="Total usage limit" value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: e.target.value })} />
        <input className="min-h-10 rounded border px-2" type="number" placeholder="Per-user limit" value={form.perUserLimit} onChange={(e) => setForm({ ...form, perUserLimit: e.target.value })} />
        <label className="text-xs font-semibold text-ink-muted">
          Starts at
          <input className="mt-1 min-h-10 w-full rounded border px-2 text-sm" type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} />
        </label>
        <label className="text-xs font-semibold text-ink-muted">
          Ends at
          <input className="mt-1 min-h-10 w-full rounded border px-2 text-sm" type="datetime-local" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} />
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={!!form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
          Active
        </label>
        <div className="flex gap-2 sm:col-span-2 md:col-span-3">
          <button type="submit" className="rounded bg-forest px-4 py-2 font-bold text-white">
            {editingId ? 'Update coupon' : 'Create coupon'}
          </button>
          {editingId ? (
            <button
              type="button"
              className="rounded border px-4 py-2 text-sm font-semibold"
              onClick={() => {
                setEditingId(null)
                setForm(empty)
              }}
            >
              Cancel edit
            </button>
          ) : null}
        </div>
      </form>

      <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white">
        <table className="min-w-[900px] w-full text-left text-sm">
          <thead className="bg-canvas">
            <tr>
              <th className="px-3 py-2">Code</th>
              <th className="px-3 py-2">Offer</th>
              <th className="px-3 py-2">Min order</th>
              <th className="px-3 py-2">Window</th>
              <th className="px-3 py-2">Used</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {data.map((c) => (
              <tr key={c.id} className="border-t border-line">
                <td className="px-3 py-2 font-bold">{c.code}</td>
                <td className="px-3 py-2">
                  {c.type === 'percentage' ? `${c.value}%` : formatInr(c.value)}
                  {c.maxDiscountPaise ? ` (max ${formatInr(c.maxDiscountPaise)})` : ''}
                </td>
                <td className="px-3 py-2">{formatInr(c.minSubtotalPaise || 0)}</td>
                <td className="px-3 py-2 text-xs">
                  {c.startsAt ? new Date(c.startsAt).toLocaleString() : '—'}
                  <br />
                  {c.endsAt ? new Date(c.endsAt).toLocaleString() : 'No end'}
                </td>
                <td className="px-3 py-2">
                  {c.usedCount || 0}
                  {c.usageLimit != null ? ` / ${c.usageLimit}` : ''}
                </td>
                <td className="px-3 py-2">{c.isActive ? 'Active' : 'Off'}</td>
                <td className="px-3 py-2">
                  <button
                    type="button"
                    className="mr-3 font-semibold text-leaf"
                    onClick={() => {
                      setEditingId(c.id)
                      setForm({
                        code: c.code,
                        type: c.type,
                        value: c.value,
                        minSubtotalPaise: c.minSubtotalPaise || 0,
                        maxDiscountPaise: c.maxDiscountPaise || '',
                        usageLimit: c.usageLimit ?? '',
                        perUserLimit: c.perUserLimit ?? 1,
                        startsAt: toLocalInput(c.startsAt),
                        endsAt: toLocalInput(c.endsAt),
                        isActive: c.isActive,
                      })
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="mr-3 font-semibold"
                    onClick={async () => {
                      await api.patch(`/admin/coupons/${c.id}`, { isActive: !c.isActive })
                      qc.invalidateQueries({ queryKey: ['coupons'] })
                    }}
                  >
                    {c.isActive ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    className="text-red-700"
                    onClick={async () => {
                      await api.delete(`/admin/coupons/${c.id}`)
                      qc.invalidateQueries({ queryKey: ['coupons'] })
                    }}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function ReviewsPage() {
  const qc = useQueryClient()
  const { data = [] } = useQuery({
    queryKey: ['admin-reviews'],
    queryFn: async () => (await api.get('/admin/reviews')).data.data,
  })
  return (
    <div>
      <h1 className="text-2xl font-bold text-forest">Reviews</h1>
      <div className="mt-4 space-y-3">
        {data.map((r) => (
          <div key={r.id} className="rounded-xl border border-line bg-white p-4">
            <p className="font-bold">
              {r.productId?.name || 'Product'} · {r.rating}/5 · {r.status}
            </p>
            <p className="text-sm text-ink-muted">{r.body}</p>
            <div className="mt-2 flex gap-2">
              {['approved', 'rejected'].map((status) => (
                <button
                  key={status}
                  type="button"
                  className="rounded border px-3 py-1 text-xs font-semibold"
                  onClick={async () => {
                    await api.patch(`/admin/reviews/${r.id}`, { status })
                    qc.invalidateQueries({ queryKey: ['admin-reviews'] })
                  }}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function ShippingPage() {
  const qc = useQueryClient()
  const [csv, setCsv] = useState('pincode,serviceable,codAvailable,zone,etdDays,city,state\n411001,1,1,metro,3,Pune,Maharashtra')
  const [pin, setPin] = useState('')
  const [message, setMessage] = useState('')
  const { data } = useQuery({
    queryKey: ['admin-shipping'],
    queryFn: async () => (await api.get('/admin/shipping/serviceability', { params: { limit: 50 } })).data,
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-forest">Shipping & serviceability</h1>
        <p className="text-sm text-ink-muted">PIN list, COD flags, and delivery estimates. Import a courier CSV anytime.</p>
      </div>
      {message ? <p className="text-sm font-semibold text-leaf">{message}</p> : null}
      <form
        className="flex flex-wrap gap-2"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!/^\d{6}$/.test(pin)) return
          const res = await api.get(`/shipping/serviceability/${pin}`)
          setMessage(
            res.data.data.serviceable
              ? `${pin}: ${res.data.data.etdLabel}${res.data.data.codAvailable ? ' · COD' : ' · prepaid only'}`
              : `${pin} is not serviceable`,
          )
        }}
      >
        <input
          className="min-h-10 rounded border px-2"
          placeholder="Look up PIN"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
        />
        <button type="submit" className="rounded bg-forest px-4 py-2 text-sm font-bold text-white">
          Check
        </button>
      </form>
      <form
        className="space-y-2"
        onSubmit={async (e) => {
          e.preventDefault()
          const res = await api.post('/admin/shipping/serviceability/import', { csv })
          setMessage(`Imported ${res.data.data.upserted} pincodes`)
          qc.invalidateQueries({ queryKey: ['admin-shipping'] })
        }}
      >
        <textarea
          className="min-h-32 w-full rounded border p-2 font-mono text-xs"
          value={csv}
          onChange={(e) => setCsv(e.target.value)}
        />
        <button type="submit" className="rounded bg-forest px-4 py-2 text-sm font-bold text-white">
          Import CSV
        </button>
      </form>
      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="min-w-[640px] w-full text-sm">
          <thead className="bg-canvas">
            <tr>
              <th className="px-3 py-2 text-left">PIN</th>
              <th className="px-3 py-2 text-left">City</th>
              <th className="px-3 py-2 text-left">Zone</th>
              <th className="px-3 py-2 text-left">ETD</th>
              <th className="px-3 py-2 text-left">COD</th>
              <th className="px-3 py-2 text-left">Serviceable</th>
            </tr>
          </thead>
          <tbody>
            {(data?.data || []).map((row) => (
              <tr key={row.pincode} className="border-t border-line">
                <td className="px-3 py-2 font-mono">{row.pincode}</td>
                <td className="px-3 py-2">{row.city || '—'}</td>
                <td className="px-3 py-2 capitalize">{row.zone}</td>
                <td className="px-3 py-2">{row.etdDays}d</td>
                <td className="px-3 py-2">{row.codAvailable ? 'Yes' : 'No'}</td>
                <td className="px-3 py-2">{row.serviceable ? 'Yes' : 'No'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function SettingsPage() {
  const qc = useQueryClient()
  const { data } = useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await api.get('/admin/settings')).data.data,
  })
  const [form, setForm] = useState(null)
  const current = form || data
  if (!current) return <p>Loading…</p>
  return (
    <div>
      <h1 className="text-2xl font-bold text-forest">Store settings</h1>
      <form
        className="mt-4 grid max-w-xl gap-3"
        onSubmit={async (e) => {
          e.preventDefault()
          await api.patch('/admin/settings', {
            storeName: current.storeName,
            supportEmail: current.supportEmail,
            supportPhone: current.supportPhone,
            homepageStats: current.homepageStats,
            hero: current.hero,
            aboutHtml: current.aboutHtml,
            farmerSupportHtml: current.farmerSupportHtml,
          })
          qc.invalidateQueries({ queryKey: ['settings'] })
        }}
      >
        {['storeName', 'supportEmail', 'supportPhone', 'aboutHtml', 'farmerSupportHtml'].map((key) => (
          <label key={key} className="text-sm">
            {key}
            <input
              className="mt-1 min-h-10 w-full rounded border px-2"
              value={current[key] || ''}
              onChange={(e) => setForm({ ...current, [key]: e.target.value })}
            />
          </label>
        ))}
        <button type="submit" className="rounded bg-forest px-4 py-3 font-bold text-white">
          Save settings
        </button>
      </form>
    </div>
  )
}

function CustomersPage() {
  const qc = useQueryClient()
  const { data = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: async () => (await api.get('/admin/customers')).data.data,
  })
  return (
    <div>
      <h1 className="text-2xl font-bold text-forest">Customers</h1>
      <div className="mt-4 space-y-2">
        {data.map((c) => (
          <div key={c.id} className="flex items-center justify-between rounded-xl border border-line bg-white p-4">
            <div>
              <p className="font-bold">{c.name}</p>
              <p className="text-sm text-ink-muted">
                {c.email} · {c.status}
              </p>
            </div>
            <button
              type="button"
              className="text-sm font-semibold"
              onClick={async () => {
                await api.patch(`/admin/customers/${c.id}`, {
                  status: c.status === 'blocked' ? 'active' : 'blocked',
                })
                qc.invalidateQueries({ queryKey: ['customers'] })
              }}
            >
              {c.status === 'blocked' ? 'Unblock' : 'Block'}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

function Field({ label, children }) {
  return (
    <label className="block text-sm">
      <span className="font-semibold text-forest">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  )
}

const inputClass = 'min-h-10 w-full rounded border border-line px-3 text-sm'
const areaClass = 'min-h-24 w-full rounded border border-line px-3 py-2 text-sm'

function LandingPageEditor() {
  const qc = useQueryClient()
  const { data } = useQuery({
    queryKey: ['admin-landing'],
    queryFn: async () => (await api.get('/admin/landing-page')).data.data,
  })
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const current = form || data

  function set(path, value) {
    setForm((prev) => {
      const base = { ...(prev || data) }
      const parts = path.split('.')
      if (parts.length === 1) return { ...base, [path]: value }
      const [a, b] = parts
      return { ...base, [a]: { ...(base[a] || {}), [b]: value } }
    })
  }

  function updateList(key, index, field, value) {
    setForm((prev) => {
      const base = { ...(prev || data) }
      const list = [...(base[key] || [])]
      list[index] = { ...list[index], [field]: value }
      return { ...base, [key]: list }
    })
  }

  function addItem(key, blank) {
    setForm((prev) => {
      const base = { ...(prev || data) }
      return { ...base, [key]: [...(base[key] || []), blank] }
    })
  }

  function removeItem(key, index) {
    setForm((prev) => {
      const base = { ...(prev || data) }
      return { ...base, [key]: (base[key] || []).filter((_, i) => i !== index) }
    })
  }

  if (!current) return <p>Loading landing page…</p>

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-forest">Ad landing page</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Controls the campaign page at <code className="rounded bg-canvas px-1">/lp</code> and{' '}
            <code className="rounded bg-canvas px-1">/campaign</code>
          </p>
        </div>
        <a
          href="/lp"
          target="_blank"
          rel="noreferrer"
          className="rounded border border-line px-3 py-2 text-sm font-semibold text-forest"
        >
          Preview page
        </a>
      </div>

      <form
        className="mt-6 space-y-8"
        onSubmit={async (e) => {
          e.preventDefault()
          setSaving(true)
          setMessage('')
          try {
            const payload = { ...current }
            delete payload.id
            delete payload._id
            delete payload.__v
            delete payload.createdAt
            delete payload.updatedAt
            delete payload.featuredProducts
            await api.put('/admin/landing-page', payload)
            setForm(null)
            qc.invalidateQueries({ queryKey: ['admin-landing'] })
            setMessage('Saved. Refresh /lp to see changes.')
          } catch (err) {
            setMessage(err.response?.data?.error?.message || 'Save failed')
          } finally {
            setSaving(false)
          }
        }}
      >
        <section className="rounded-xl border border-line bg-white p-4 sm:p-5">
          <h2 className="font-bold text-forest">Publish & SEO</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={!!current.isPublished}
                onChange={(e) => set('isPublished', e.target.checked)}
              />
              Published (visible on /lp)
            </label>
            <Field label="SEO title">
              <input className={inputClass} value={current.seoTitle || ''} onChange={(e) => set('seoTitle', e.target.value)} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="SEO description">
                <textarea className={areaClass} value={current.seoDescription || ''} onChange={(e) => set('seoDescription', e.target.value)} />
              </Field>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-line bg-white p-4 sm:p-5">
          <h2 className="font-bold text-forest">Hero / brand campaign</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {[
              ['brandName', 'Brand name'],
              ['legalLine', 'Legal line'],
              ['heroEyebrow', 'Hero eyebrow'],
              ['heroHeadline', 'Hero headline'],
              ['heroImageUrl', 'Hero image URL'],
              ['stickyCtaLabel', 'Sticky CTA label'],
              ['stickyCtaHref', 'Sticky CTA link'],
            ].map(([key, label]) => (
              <Field key={key} label={label}>
                <input className={inputClass} value={current[key] || ''} onChange={(e) => set(key, e.target.value)} />
              </Field>
            ))}
            <div className="sm:col-span-2">
              <Field label="Hero subheadline">
                <textarea className={areaClass} value={current.heroSubheadline || ''} onChange={(e) => set('heroSubheadline', e.target.value)} />
              </Field>
            </div>
            <Field label="Primary CTA label">
              <input className={inputClass} value={current.primaryCta?.label || ''} onChange={(e) => set('primaryCta.label', e.target.value)} />
            </Field>
            <Field label="Primary CTA link">
              <input className={inputClass} value={current.primaryCta?.href || ''} onChange={(e) => set('primaryCta.href', e.target.value)} />
            </Field>
            <Field label="Secondary CTA label">
              <input className={inputClass} value={current.secondaryCta?.label || ''} onChange={(e) => set('secondaryCta.label', e.target.value)} />
            </Field>
            <Field label="Secondary CTA link">
              <input className={inputClass} value={current.secondaryCta?.href || ''} onChange={(e) => set('secondaryCta.href', e.target.value)} />
            </Field>
            <Field label="Hero overlay strength (40–90)">
              <input
                type="number"
                min={40}
                max={90}
                className={inputClass}
                value={current.heroOverlayStrength ?? 70}
                onChange={(e) => set('heroOverlayStrength', Number(e.target.value))}
              />
            </Field>
          </div>
        </section>

        <section className="rounded-xl border border-line bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-forest">Stats strip</h2>
            <button type="button" className="text-sm font-semibold text-leaf" onClick={() => addItem('stats', { value: '0', label: 'New stat' })}>
              + Add
            </button>
          </div>
          <div className="mt-3 space-y-3">
            {(current.stats || []).map((stat, i) => (
              <div key={i} className="grid gap-2 rounded-lg border border-line p-3 sm:grid-cols-[1fr_1fr_auto]">
                <input className={inputClass} placeholder="Value" value={stat.value || ''} onChange={(e) => updateList('stats', i, 'value', e.target.value)} />
                <input className={inputClass} placeholder="Label" value={stat.label || ''} onChange={(e) => updateList('stats', i, 'label', e.target.value)} />
                <button type="button" className="text-sm text-danger" onClick={() => removeItem('stats', i)}>Remove</button>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-line bg-white p-4 sm:p-5">
          <h2 className="font-bold text-forest">Brand story</h2>
          <div className="mt-3 grid gap-3">
            {['storyEyebrow', 'storyTitle', 'storyImageUrl'].map((key) => (
              <Field key={key} label={key}>
                <input className={inputClass} value={current[key] || ''} onChange={(e) => set(key, e.target.value)} />
              </Field>
            ))}
            <Field label="Story body">
              <textarea className={areaClass} value={current.storyBody || ''} onChange={(e) => set('storyBody', e.target.value)} />
            </Field>
          </div>
        </section>

        <section className="rounded-xl border border-line bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-forest">Pillars (why Tamim)</h2>
            <button
              type="button"
              className="text-sm font-semibold text-leaf"
              onClick={() => addItem('pillars', { title: 'New pillar', body: '', imageUrl: '' })}
            >
              + Add
            </button>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Pillars title">
              <input className={inputClass} value={current.pillarsTitle || ''} onChange={(e) => set('pillarsTitle', e.target.value)} />
            </Field>
            <Field label="Pillars subtitle">
              <input className={inputClass} value={current.pillarsSubtitle || ''} onChange={(e) => set('pillarsSubtitle', e.target.value)} />
            </Field>
          </div>
          <div className="mt-3 space-y-3">
            {(current.pillars || []).map((item, i) => (
              <div key={i} className="space-y-2 rounded-lg border border-line p-3">
                <input className={inputClass} placeholder="Title" value={item.title || ''} onChange={(e) => updateList('pillars', i, 'title', e.target.value)} />
                <textarea className={areaClass} placeholder="Body" value={item.body || ''} onChange={(e) => updateList('pillars', i, 'body', e.target.value)} />
                <input className={inputClass} placeholder="Image URL" value={item.imageUrl || ''} onChange={(e) => updateList('pillars', i, 'imageUrl', e.target.value)} />
                <button type="button" className="text-sm text-danger" onClick={() => removeItem('pillars', i)}>Remove</button>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-line bg-white p-4 sm:p-5">
          <h2 className="font-bold text-forest">Product showcase</h2>
          <p className="mt-1 text-xs text-ink-muted">Featured products auto-load from catalogue. Edit titles/CTAs and highlight tiles here.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {['showcaseEyebrow', 'showcaseTitle', 'showcaseSubtitle'].map((key) => (
              <Field key={key} label={key}>
                <input className={inputClass} value={current[key] || ''} onChange={(e) => set(key, e.target.value)} />
              </Field>
            ))}
            <Field label="Showcase CTA label">
              <input className={inputClass} value={current.showcaseCta?.label || ''} onChange={(e) => set('showcaseCta.label', e.target.value)} />
            </Field>
            <Field label="Showcase CTA link">
              <input className={inputClass} value={current.showcaseCta?.href || ''} onChange={(e) => set('showcaseCta.href', e.target.value)} />
            </Field>
          </div>
          <div className="mt-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-forest">Highlight tiles</h3>
            <button
              type="button"
              className="text-sm font-semibold text-leaf"
              onClick={() => addItem('highlights', { title: 'New highlight', body: '', imageUrl: '', href: '/shop' })}
            >
              + Add
            </button>
          </div>
          <div className="mt-2 space-y-3">
            {(current.highlights || []).map((item, i) => (
              <div key={i} className="space-y-2 rounded-lg border border-line p-3">
                {['title', 'body', 'imageUrl', 'href'].map((field) => (
                  <input
                    key={field}
                    className={inputClass}
                    placeholder={field}
                    value={item[field] || ''}
                    onChange={(e) => updateList('highlights', i, field, e.target.value)}
                  />
                ))}
                <button type="button" className="text-sm text-danger" onClick={() => removeItem('highlights', i)}>Remove</button>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-line bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-forest">Farmer voices</h2>
            <button
              type="button"
              className="text-sm font-semibold text-leaf"
              onClick={() => addItem('voices', { name: '', location: '', quote: '', photoUrl: '' })}
            >
              + Add
            </button>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Section eyebrow">
              <input className={inputClass} value={current.voicesEyebrow || ''} onChange={(e) => set('voicesEyebrow', e.target.value)} />
            </Field>
            <Field label="Section title">
              <input className={inputClass} value={current.voicesTitle || ''} onChange={(e) => set('voicesTitle', e.target.value)} />
            </Field>
          </div>
          <div className="mt-3 space-y-3">
            {(current.voices || []).map((item, i) => (
              <div key={i} className="space-y-2 rounded-lg border border-line p-3">
                {['name', 'location', 'photoUrl'].map((field) => (
                  <input
                    key={field}
                    className={inputClass}
                    placeholder={field}
                    value={item[field] || ''}
                    onChange={(e) => updateList('voices', i, field, e.target.value)}
                  />
                ))}
                <textarea className={areaClass} placeholder="quote" value={item.quote || ''} onChange={(e) => updateList('voices', i, 'quote', e.target.value)} />
                <button type="button" className="text-sm text-danger" onClick={() => removeItem('voices', i)}>Remove</button>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-line bg-white p-4 sm:p-5">
          <h2 className="font-bold text-forest">Offer + final CTA</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {['offerBadge', 'offerTitle', 'offerImageUrl', 'finalTitle'].map((key) => (
              <Field key={key} label={key}>
                <input className={inputClass} value={current[key] || ''} onChange={(e) => set(key, e.target.value)} />
              </Field>
            ))}
            <div className="sm:col-span-2">
              <Field label="Offer body">
                <textarea className={areaClass} value={current.offerBody || ''} onChange={(e) => set('offerBody', e.target.value)} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Final body">
                <textarea className={areaClass} value={current.finalBody || ''} onChange={(e) => set('finalBody', e.target.value)} />
              </Field>
            </div>
            <Field label="Offer CTA label">
              <input className={inputClass} value={current.offerCta?.label || ''} onChange={(e) => set('offerCta.label', e.target.value)} />
            </Field>
            <Field label="Offer CTA link">
              <input className={inputClass} value={current.offerCta?.href || ''} onChange={(e) => set('offerCta.href', e.target.value)} />
            </Field>
            <Field label="Final CTA label">
              <input className={inputClass} value={current.finalCta?.label || ''} onChange={(e) => set('finalCta.label', e.target.value)} />
            </Field>
            <Field label="Final CTA link">
              <input className={inputClass} value={current.finalCta?.href || ''} onChange={(e) => set('finalCta.href', e.target.value)} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Footer note">
                <input className={inputClass} value={current.footerNote || ''} onChange={(e) => set('footerNote', e.target.value)} />
              </Field>
            </div>
          </div>
        </section>

        {message ? <p className="text-sm font-semibold text-leaf">{message}</p> : null}
        <button type="submit" disabled={saving} className="rounded bg-forest px-5 py-3 font-bold text-white disabled:opacity-60">
          {saving ? 'Saving…' : 'Save landing page'}
        </button>
      </form>
    </div>
  )
}

export default function AdminApp() {
  return (
    <QueryClientProvider client={adminQueryClient}>
      <Helmet>
        <title>Tamim Seeds Admin</title>
      </Helmet>
      <Routes>
        <Route path="login" element={<Navigate to="/admin" replace />} />
        <Route element={<RequireAdmin />}>
          <Route element={<Shell />}>
            <Route index element={<Dashboard />} />
            <Route path="products" element={<ProductsPage />} />
            <Route
              path="categories"
              element={
                <ResourceTable
                  title="Categories"
                  queryKey="admin-categories"
                  path="/admin/categories"
                  columns={[
                    { key: 'name', label: 'Name' },
                    { key: 'slug', label: 'Slug' },
                    { key: 'showOnHome', label: 'Home', render: (r) => (r.showOnHome ? 'Yes' : 'No') },
                  ]}
                  createFields={[
                    { name: 'name', label: 'Name' },
                    { name: 'slug', label: 'Slug (optional)' },
                  ]}
                />
              }
            />
            <Route path="inventory" element={<InventoryPage />} />
            <Route path="orders" element={<OrdersPage />} />
            <Route path="orders/:id" element={<OrderDetailPage />} />
            <Route path="shipping" element={<ShippingPage />} />
            <Route path="customers" element={<CustomersPage />} />
            <Route path="coupons" element={<CouponsPage />} />
            <Route
              path="banners"
              element={
                <ResourceTable
                  title="Banners"
                  queryKey="banners"
                  path="/admin/banners"
                  columns={[
                    { key: 'title', label: 'Title' },
                    { key: 'placement', label: 'Placement' },
                    {
                      key: 'image',
                      label: 'Image',
                      render: (r) => (r.image?.url ? 'Yes' : '—'),
                    },
                  ]}
                  createFields={[
                    { name: 'title', label: 'Title' },
                    { name: 'subtitle', label: 'Subtitle' },
                    { name: 'placement', label: 'home_hero|home_mid|category_strip' },
                    { name: 'href', label: 'Href' },
                    { name: 'cta', label: 'CTA label' },
                    { name: 'imageUrl', label: 'Image URL' },
                  ]}
                />
              }
            />
            <Route path="reviews" element={<ReviewsPage />} />
            <Route
              path="blog"
              element={
                <ResourceTable
                  title="Blog"
                  queryKey="blog-admin"
                  path="/admin/blog"
                  columns={[
                    { key: 'title', label: 'Title' },
                    { key: 'isPublished', label: 'Published', render: (r) => (r.isPublished ? 'Yes' : 'No') },
                  ]}
                  createFields={[
                    { name: 'title', label: 'Title' },
                    { name: 'excerpt', label: 'Excerpt' },
                    { name: 'body', label: 'Body' },
                  ]}
                />
              }
            />
            <Route
              path="crop-guides"
              element={
                <ResourceTable
                  title="Crop Guides"
                  queryKey="guides-admin"
                  path="/admin/crop-guides"
                  columns={[
                    { key: 'title', label: 'Title' },
                    { key: 'cropType', label: 'Crop' },
                  ]}
                  createFields={[
                    { name: 'title', label: 'Title' },
                    { name: 'cropType', label: 'Crop type' },
                    { name: 'body', label: 'Body' },
                  ]}
                />
              }
            />
            <Route
              path="testimonials"
              element={
                <ResourceTable
                  title="Testimonials"
                  queryKey="testimonials-admin"
                  path="/admin/testimonials"
                  columns={[
                    { key: 'name', label: 'Name' },
                    { key: 'location', label: 'Location' },
                  ]}
                  createFields={[
                    { name: 'name', label: 'Name' },
                    { name: 'location', label: 'Location' },
                    { name: 'quote', label: 'Quote' },
                  ]}
                />
              }
            />
            <Route
              path="messages"
              element={
                <ResourceTable
                  title="Contact messages"
                  queryKey="messages"
                  path="/admin/contact-messages"
                  columns={[
                    { key: 'name', label: 'Name' },
                    { key: 'email', label: 'Email' },
                    { key: 'message', label: 'Message' },
                  ]}
                />
              }
            />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="landing-page" element={<LandingPageEditor />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Route>
        </Route>
      </Routes>
    </QueryClientProvider>
  )
}
