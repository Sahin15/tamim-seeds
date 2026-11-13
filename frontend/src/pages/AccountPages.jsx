import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  Bell,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  MapPin,
  Package,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  User as UserIcon,
} from 'lucide-react'
import api from '@/lib/api'
import { Seo } from '@/components/Seo'
import { Button } from '@/components/ui/Button'
import { useAuthStore } from '@/stores/auth'
import { useCartStore, useUiStore } from '@/stores/cart'
import { cn, formatInr, formatInrExact } from '@/lib/utils'
import { openRazorpayCheckout } from '@/lib/razorpay'

const PLACEHOLDER_IMAGE = '/placeholder-seed.svg'

const checkoutAddressSchema = z.object({
  guestEmail: z.string().email('Enter a valid email').optional().or(z.literal('')),
  fullName: z.string().min(2, 'Enter recipient full name'),
  phone: z.string().min(10, 'Enter a valid 10-digit mobile number'),
  line1: z.string().min(3, 'Enter house, street or village address'),
  line2: z.string().optional(),
  city: z.string().min(2, 'Enter city or district'),
  state: z.string().min(2, 'Enter state'),
  pincode: z.string().regex(/^\d{6}$/, 'PIN code must be 6 digits'),
})

const addressFormSchema = z.object({
  label: z.string().optional(),
  fullName: z.string().min(2, 'Enter recipient full name'),
  phone: z.string().min(10, 'Enter a valid 10-digit mobile number'),
  line1: z.string().min(3, 'Enter address line 1'),
  line2: z.string().optional(),
  city: z.string().min(2, 'Enter city or district'),
  state: z.string().min(2, 'Enter state'),
  pincode: z.string().regex(/^\d{6}$/, 'PIN must be 6 digits'),
  isDefault: z.boolean().optional(),
})

async function verifyPayment(order, paymentResponse, guestEmail) {
  const { data } = await api.post('/payments/verify', {
    orderId: order.id,
    razorpayOrderId: paymentResponse?.razorpay_order_id,
    razorpayPaymentId: paymentResponse?.razorpay_payment_id,
    razorpaySignature: paymentResponse?.razorpay_signature,
    guestEmail: guestEmail || undefined,
  })
  return data.data
}

const STATUS_STYLE = {
  pending_payment: 'bg-gold/25 text-forest',
  paid: 'bg-leaf/15 text-leaf',
  confirmed: 'bg-leaf/15 text-leaf',
  packed: 'bg-leaf/20 text-forest',
  shipped: 'bg-forest text-white',
  out_for_delivery: 'bg-forest text-gold',
  delivered: 'bg-leaf text-white',
  cancelled: 'bg-danger/10 text-danger',
  returned: 'bg-line text-ink-muted',
  rto: 'bg-danger/10 text-danger',
  refunded: 'bg-line text-ink',
  partially_refunded: 'bg-gold/20 text-forest',
}

export function StatusPill({ status }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold capitalize',
        STATUS_STYLE[status] || 'bg-line text-ink-muted',
      )}
    >
      {String(status || '').replaceAll('_', ' ')}
    </span>
  )
}

export function OrderTimeline({ order }) {
  const isTerminalIssue = ['cancelled', 'returned', 'rto', 'delivery_failed', 'refunded'].includes(
    order.status,
  )
  const steps =
    order.paymentMethod === 'cod'
      ? [
          { key: 'confirmed', label: 'Confirmed' },
          { key: 'packed', label: 'Packed' },
          { key: 'shipped', label: 'Shipped' },
          { key: 'out_for_delivery', label: 'Out for Delivery' },
          { key: 'delivered', label: 'Delivered' },
        ]
      : [
          { key: 'pending_payment', label: 'Order Placed' },
          { key: 'paid', label: 'Paid' },
          { key: 'packed', label: 'Packed' },
          { key: 'shipped', label: 'Shipped' },
          { key: 'delivered', label: 'Delivered' },
        ]

  const rankMap = {
    pending_payment: 0,
    paid: 1,
    confirmed: order.paymentMethod === 'cod' ? 0 : 1,
    packed: order.paymentMethod === 'cod' ? 1 : 2,
    shipped: order.paymentMethod === 'cod' ? 2 : 3,
    out_for_delivery: 3,
    delivered: steps.length - 1,
  }
  const activeIdx = rankMap[order.status] ?? -1

  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      {isTerminalIssue ? (
        <div className="rounded-xl border border-danger/30 bg-danger/5 p-4">
          <p className="font-bold capitalize text-danger">
            Order {order.status.replaceAll('_', ' ')}
          </p>
          {order.cancelReason ? (
            <p className="mt-1 text-xs text-ink-muted">{order.cancelReason}</p>
          ) : null}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {steps.map((step, i) => {
            const done = i <= activeIdx
            return (
              <div key={step.key} className="flex items-center gap-2 sm:flex-col sm:text-center">
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold transition',
                    done ? 'bg-leaf text-white' : 'bg-canvas text-ink-muted border border-line',
                  )}
                >
                  {done ? <Check className="h-4 w-4" /> : i + 1}
                </span>
                <span
                  className={cn(
                    'text-xs font-bold',
                    done ? 'text-forest' : 'text-ink-muted',
                  )}
                >
                  {step.label}
                </span>
              </div>
            )
          })}
        </div>
      )}

      {(order.statusHistory || []).length > 0 ? (
        <div className="mt-5 border-t border-line pt-4">
          <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Activity Log</p>
          <ul className="mt-2 space-y-1.5 text-xs text-ink-muted">
            {[...order.statusHistory].reverse().map((h, i) => (
              <li key={i} className="flex flex-wrap justify-between gap-2">
                <span className="font-semibold capitalize text-forest">
                  {String(h.status || '').replaceAll('_', ' ')}
                  {h.note ? ` · ${h.note}` : ''}
                </span>
                <span>{h.at ? new Date(h.at).toLocaleString('en-IN') : ''}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}

export function CheckoutPage() {
  const user = useAuthStore((s) => s.user)
  const items = useCartStore((s) => s.items)
  const couponCode = useCartStore((s) => s.couponCode)
  const setCouponCode = useCartStore((s) => s.setCouponCode)
  const clear = useCartStore((s) => s.clear)
  const replaceFromServer = useCartStore((s) => s.replaceFromServer)
  const clearCoupon = useCartStore((s) => s.clearCoupon)
  const showToast = useUiStore((s) => s.showToast)
  const navigate = useNavigate()
  const qc = useQueryClient()

  const [addressId, setAddressId] = useState('')
  const [saveAddress, setSaveAddress] = useState(true)
  const [notes, setNotes] = useState('')
  const [codeInput, setCodeInput] = useState(couponCode || '')
  const [busy, setBusy] = useState(false)
  const [pricing, setPricing] = useState(null)
  const [couponError, setCouponError] = useState('')
  const [quoteReady, setQuoteReady] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState('prepaid')
  const [shippingInfo, setShippingInfo] = useState(null)
  const idempotencyKey = useRef(crypto.randomUUID())

  const form = useForm({
    resolver: zodResolver(checkoutAddressSchema),
    defaultValues: {
      guestEmail: user?.email || '',
      fullName: user?.name || '',
      phone: user?.phone || '',
      line1: '',
      line2: '',
      city: '',
      state: '',
      pincode: localStorage.getItem('tamim-pincode') || '',
    },
  })

  const { data: addresses = [] } = useQuery({
    queryKey: ['addresses'],
    queryFn: async () => (await api.get('/me/addresses')).data.data,
    enabled: Boolean(user),
  })

  const usingNewAddress = !user || !addresses.length || addressId === '__new__'
  const watchedPin = form.watch('pincode')
  const selectedAddress = usingNewAddress ? null : addresses.find((a) => a.id === addressId)
  const pincode = selectedAddress?.pincode || watchedPin

  useEffect(() => {
    setCodeInput(couponCode || '')
  }, [couponCode])

  useEffect(() => {
    if (addresses[0] && !addressId) setAddressId(addresses[0].id)
  }, [addresses, addressId])

  useEffect(() => {
    if (!items.length) return undefined
    let cancelled = false
    api
      .post('/cart/quote', {
        items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        couponCode: couponCode || undefined,
        pincode: /^\d{6}$/.test(pincode || '') ? pincode : undefined,
        paymentMethod,
      })
      .then((res) => {
        if (cancelled) return
        if (res.data.data.items?.length) {
          replaceFromServer(res.data.data.items, res.data.data.couponCode)
        }
        setPricing(res.data.data.pricing)
        setShippingInfo(res.data.data.shipping || null)
        if (res.data.data.couponError) {
          setCouponError(res.data.data.couponError)
          clearCoupon()
        } else {
          setCouponError('')
        }
        setQuoteReady(true)
      })
      .catch(() => {
        if (!cancelled) showToast('Could not refresh totals')
      })
    return () => {
      cancelled = true
    }
  }, [user, items.length, couponCode, pincode, paymentMethod])

  if (!items.length && !busy) return <Navigate to="/cart" replace />

  async function applyCheckoutCoupon(e) {
    e.preventDefault()
    const code = codeInput.trim().toUpperCase()
    if (!code) return
    setCouponError('')
    setCouponCode(code)
    showToast(`Checking code ${code}…`)
  }

  async function removeCheckoutCoupon() {
    clearCoupon()
    setCodeInput('')
    setCouponError('')
    try {
      await api.delete('/cart/coupon')
    } catch {}
  }

  async function finishPaid(order) {
    showToast('Order placed successfully')
    qc.invalidateQueries({ queryKey: ['my-orders'] })
    if (user) navigate(`/account/orders/${order.id}`)
    else navigate('/checkout/success', { state: { order } })
    clear()
  }

  async function payForOrder(order, payment, guestEmail, prefill) {
    if (payment?.method === 'cod' || payment?.provider === 'cod') {
      await finishPaid(order)
      return
    }
    if (payment.mock) {
      const paid = await verifyPayment(order, {}, guestEmail)
      await finishPaid(paid)
      return
    }
    const paid = await openRazorpayCheckout({
      payment,
      order,
      prefill,
      onSuccess: (response) => verifyPayment(order, response, guestEmail),
      onDismiss: () => showToast('Payment window closed — you can retry from your order page'),
    })
    if (paid) await finishPaid(paid)
  }

  async function placeOrder(values) {
    try {
      setBusy(true)
      if (!user && !values.guestEmail) {
        form.setError('guestEmail', { type: 'manual', message: 'Enter a valid email' })
        return
      }
      const payload = {
        notes: notes.trim() || undefined,
        couponCode: couponCode || undefined,
        items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        paymentMethod,
      }
      if (!usingNewAddress && addressId) {
        payload.addressId = addressId
      } else {
        const addrObj = {
          fullName: values.fullName,
          phone: values.phone,
          line1: values.line1,
          line2: values.line2 || undefined,
          city: values.city,
          state: values.state,
          pincode: values.pincode,
        }
        if (user && saveAddress) {
          try {
            const saved = await api.post('/me/addresses', addrObj)
            payload.addressId = saved.data.data.id
            qc.invalidateQueries({ queryKey: ['addresses'] })
          } catch {
            payload.address = addrObj
          }
        } else {
          payload.address = addrObj
        }
        if (!user) {
          payload.guestEmail = values.guestEmail
          payload.guestPhone = values.phone
        }
      }

      const { data } = await api.post('/orders', payload, {
        headers: { 'Idempotency-Key': idempotencyKey.current },
      })
      await payForOrder(data.data.order, data.data.payment, payload.guestEmail, {
        name: selectedAddress?.fullName || values.fullName || user?.name,
        email: payload.guestEmail || user?.email,
        contact: selectedAddress?.phone || values.phone || user?.phone,
      })
    } catch (err) {
      showToast(err.response?.data?.error?.message || err.message || 'Checkout failed')
    } finally {
      setBusy(false)
    }
  }

  const subtotal = pricing?.subtotalPaise
  const discount = pricing?.discountPaise || 0
  const shipping = pricing?.shippingPaise
  const tax = pricing?.taxPaise || 0
  const codFee = pricing?.codFeePaise || 0
  const total = pricing?.totalPaise
  const shipError = shippingInfo?.error
  const etdLabel = shippingInfo?.serviceability?.etdLabel
  const codEligible = Boolean(shippingInfo?.codEligible)

  return (
    <>
      <Seo title="Checkout" />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-6">
          <h1 className="text-2xl font-extrabold text-forest sm:text-3xl">Secure Checkout</h1>
          {!user ? (
            <p className="mt-1.5 text-sm text-ink-muted">
              Checking out as a guest.{' '}
              <Link to="/login?next=/checkout" className="font-bold text-leaf hover:underline">
                Sign in
              </Link>{' '}
              for faster saved addresses & order tracking.
            </p>
          ) : null}
        </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
          <div className="space-y-6">
            {user && addresses.length > 0 ? (
              <div className="rounded-2xl border border-line bg-white p-5">
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-forest">
                  <MapPin className="h-5 w-5 text-leaf" />
                  Delivery Address
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {addresses.map((a) => (
                    <label
                      key={a.id}
                      className={cn(
                        'flex cursor-pointer gap-3 rounded-xl border p-4 transition',
                        addressId === a.id
                          ? 'border-forest bg-leaf/5 ring-1 ring-forest'
                          : 'border-line hover:border-leaf/50',
                      )}
                    >
                      <input
                        type="radio"
                        checked={addressId === a.id}
                        onChange={() => setAddressId(a.id)}
                        className="mt-1 accent-forest"
                      />
                      <span className="min-w-0 text-sm">
                        <span className="flex items-center gap-2 font-bold text-forest">
                          {a.fullName}
                          {a.label ? (
                            <span className="rounded bg-canvas px-1.5 py-0.5 text-[10px] font-bold uppercase text-ink-muted">
                              {a.label}
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-0.5 block text-xs text-ink-muted">
                          {a.line1}
                          {a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state} – {a.pincode}
                        </span>
                        <span className="mt-1 block text-xs font-semibold text-ink">
                          Phone: {a.phone}
                        </span>
                      </span>
                    </label>
                  ))}
                  <label
                    className={cn(
                      'flex cursor-pointer items-center gap-3 rounded-xl border border-dashed p-4 transition',
                      addressId === '__new__'
                        ? 'border-forest bg-leaf/5 ring-1 ring-forest'
                        : 'border-line hover:border-leaf/50',
                    )}
                  >
                    <input
                      type="radio"
                      checked={addressId === '__new__'}
                      onChange={() => setAddressId('__new__')}
                      className="accent-forest"
                    />
                    <span className="flex items-center gap-2 text-sm font-bold text-leaf">
                      <Plus className="h-4 w-4" />
                      Deliver to a new address
                    </span>
                  </label>
                </div>
              </div>
            ) : null}

            <form
              id="checkout-form"
              className="space-y-4 rounded-2xl border border-line bg-white p-5"
              onSubmit={form.handleSubmit(placeOrder)}
            >
              {usingNewAddress ? (
                <>
                  <h2 className="text-lg font-extrabold text-forest">
                    {user ? 'New Shipping Address' : 'Contact & Shipping Details'}
                  </h2>
                  {!user ? (
                    <Field
                      form={form}
                      name="guestEmail"
                      label="Email for order receipt"
                      type="email"
                      placeholder="you@example.com"
                    />
                  ) : null}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field form={form} name="fullName" label="Full name" placeholder="Ramesh Singh" />
                    <Field
                      form={form}
                      name="phone"
                      label="Mobile number"
                      inputMode="tel"
                      placeholder="10-digit mobile"
                    />
                  </div>
                  <Field
                    form={form}
                    name="line1"
                    label="Address line 1"
                    placeholder="House no., street, or village"
                  />
                  <Field
                    form={form}
                    name="line2"
                    label="Landmark / Taluka (optional)"
                    placeholder="Near mandi gate"
                  />
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field form={form} name="city" label="City / District" placeholder="Pune" />
                    <Field form={form} name="state" label="State" placeholder="Maharashtra" />
                    <Field
                      form={form}
                      name="pincode"
                      label="PIN code"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="411001"
                    />
                  </div>
                  {user ? (
                    <label className="flex cursor-pointer items-center gap-2 pt-1 text-sm font-medium text-forest">
                      <input
                        type="checkbox"
                        checked={saveAddress}
                        onChange={(e) => setSaveAddress(e.target.checked)}
                        className="h-4 w-4 accent-forest"
                      />
                      Save this address to my account for future orders
                    </label>
                  ) : null}
                </>
              ) : null}

              <div className={cn(usingNewAddress && 'border-t border-line pt-4')}>
                <label className="block text-sm">
                  <span className="font-semibold text-forest">
                    Delivery / Farm Notes (optional)
                  </span>
                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Call before arrival or leave with farm caretaker"
                    className="mt-1 min-h-11 w-full rounded-lg border border-line px-3 text-sm"
                  />
                </label>
              </div>
            </form>

            {pincode && /^\d{6}$/.test(pincode) ? (
              <div className="rounded-2xl border border-line bg-white p-5">
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-forest">
                  <CreditCard className="h-5 w-5 text-leaf" />
                  Payment Method
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label
                    className={cn(
                      'flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition',
                      paymentMethod === 'prepaid'
                        ? 'border-forest bg-leaf/5 ring-1 ring-forest'
                        : 'border-line',
                    )}
                  >
                    <input
                      type="radio"
                      checked={paymentMethod === 'prepaid'}
                      onChange={() => setPaymentMethod('prepaid')}
                      className="mt-1 accent-forest"
                    />
                    <span>
                      <span className="block text-sm font-bold text-forest">
                        Pay Online (UPI / Cards / NetBanking)
                      </span>
                      <span className="mt-0.5 block text-xs text-ink-muted">
                        Instant confirmation · No extra fee
                      </span>
                    </span>
                  </label>
                  <label
                    className={cn(
                      'flex items-start gap-3 rounded-xl border p-4 transition',
                      !codEligible
                        ? 'cursor-not-allowed bg-canvas opacity-60'
                        : paymentMethod === 'cod'
                          ? 'cursor-pointer border-forest bg-leaf/5 ring-1 ring-forest'
                          : 'cursor-pointer border-line',
                    )}
                  >
                    <input
                      type="radio"
                      checked={paymentMethod === 'cod'}
                      disabled={!codEligible}
                      onChange={() => setPaymentMethod('cod')}
                      className="mt-1 accent-forest"
                    />
                    <span>
                      <span className="block text-sm font-bold text-forest">Cash on Delivery</span>
                      <span className="mt-0.5 block text-xs text-ink-muted">
                        {!codEligible
                          ? 'Not available for this PIN or order total'
                          : 'Pay cash / UPI on parcel arrival'}
                      </span>
                    </span>
                  </label>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-line bg-white p-5 text-sm text-ink-muted">
                Enter your 6-digit PIN code above to check delivery timeline and Cash on Delivery eligibility.
              </div>
            )}
          </div>

          <aside className="h-fit rounded-2xl border border-line bg-white p-5 lg:sticky lg:top-24">
            <h2 className="text-xl font-extrabold text-forest">Order Summary</h2>

            <form onSubmit={applyCheckoutCoupon} className="mt-4 space-y-2">
              <div className="flex gap-2">
                <input
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder="Promo code"
                  className="min-h-10 min-w-0 flex-1 rounded-lg border border-line px-3 text-sm font-semibold uppercase"
                />
                <Button type="submit" variant="outline" size="sm">
                  Apply
                </Button>
              </div>
              {couponCode ? (
                <button
                  type="button"
                  onClick={removeCheckoutCoupon}
                  className="text-xs font-bold text-leaf hover:underline"
                >
                  Remove {couponCode}
                </button>
              ) : null}
              {couponError ? <p className="text-xs font-semibold text-danger">{couponError}</p> : null}
            </form>

            {!quoteReady ? (
              <div className="mt-5 space-y-2">
                <div className="h-5 animate-pulse rounded bg-line" />
                <div className="h-5 w-2/3 animate-pulse rounded bg-line" />
                <div className="h-8 animate-pulse rounded bg-line" />
              </div>
            ) : (
              <>
                <ul className="mt-5 max-h-56 space-y-2.5 overflow-y-auto border-t border-line pt-4 text-sm">
                  {items.map((i) => (
                    <li key={i.variantId} className="flex items-center justify-between gap-3">
                      <span className="min-w-0 truncate">
                        <span className="font-semibold text-forest">{i.name}</span>{' '}
                        <span className="text-xs text-ink-muted">
                          ({i.packLabel}) × {i.quantity}
                        </span>
                      </span>
                      <span className="shrink-0 font-bold tabular">
                        {formatInrExact(i.pricePaise * i.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Subtotal</span>
                    <span className="font-bold tabular">{formatInrExact(subtotal)}</span>
                  </div>
                  {discount > 0 ? (
                    <div className="flex justify-between text-leaf">
                      <span>Discount {pricing?.couponCode ? `(${pricing.couponCode})` : ''}</span>
                      <span className="font-bold tabular">−{formatInrExact(discount)}</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Shipping</span>
                    <span className="font-bold tabular">
                      {shipping ? formatInrExact(shipping) : 'Free'}
                    </span>
                  </div>
                  {tax > 0 ? (
                    <div className="flex justify-between">
                      <span className="text-ink-muted">GST</span>
                      <span className="font-bold tabular">{formatInrExact(tax)}</span>
                    </div>
                  ) : null}
                  {codFee > 0 ? (
                    <div className="flex justify-between">
                      <span className="text-ink-muted">COD handling fee</span>
                      <span className="font-bold tabular">{formatInrExact(codFee)}</span>
                    </div>
                  ) : null}
                  {etdLabel ? (
                    <p className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-leaf">
                      <Truck className="h-3.5 w-3.5" /> {etdLabel}
                    </p>
                  ) : null}
                  {shipError ? <p className="text-xs font-semibold text-danger">{shipError}</p> : null}

                  <p className="flex justify-between border-t border-line pt-3 text-base font-extrabold text-forest">
                    <span>Total Payable</span>
                    <span className="tabular">{formatInrExact(total)}</span>
                  </p>
                </div>
              </>
            )}

            <Button
              type={usingNewAddress ? 'submit' : 'button'}
              form={usingNewAddress ? 'checkout-form' : undefined}
              variant="forest"
              className="mt-5 w-full"
              disabled={busy || !quoteReady || pricing == null || Boolean(shipError)}
              onClick={usingNewAddress ? undefined : () => placeOrder({})}
            >
              {busy
                ? 'Processing Order…'
                : paymentMethod === 'cod'
                  ? `Place COD Order · ${total != null ? formatInrExact(total) : ''}`
                  : `Pay ${total != null ? formatInrExact(total) : 'Now'}`}
            </Button>

            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-ink-muted">
              <ShieldCheck className="h-4 w-4 text-leaf" />
              100% genuine Tamim Seeds pack guarantee
            </p>
          </aside>
        </div>
      </div>
    </>
  )
}

function Field({ form, name, label, type = 'text', inputMode, maxLength, placeholder }) {
  return (
    <label className="block text-sm">
      <span className="font-semibold text-forest">{label}</span>
      <input
        type={type}
        inputMode={inputMode}
        maxLength={maxLength}
        placeholder={placeholder}
        className="mt-1 min-h-11 w-full rounded-lg border border-line px-3 text-sm"
        {...form.register(name)}
      />
      {form.formState.errors[name] ? (
        <span className="mt-1 block text-xs font-medium text-danger">
          {form.formState.errors[name].message}
        </span>
      ) : null}
    </label>
  )
}

export function CheckoutSuccessPage() {
  const location = useLocation()
  const order = location.state?.order
  const setSession = useAuthStore((s) => s.setSession)
  const showToast = useUiStore((s) => s.showToast)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [claimed, setClaimed] = useState(false)
  if (!order) return <Navigate to="/shop" replace />

  async function claim() {
    try {
      setBusy(true)
      const { data } = await api.post(`/orders/${order.id}/claim`, {
        guestEmail: order.guestEmail,
        password,
        name: order.shippingAddress?.fullName,
      })
      setSession(data.data.user, data.data.accessToken)
      setClaimed(true)
      showToast('Account created & order linked')
    } catch (err) {
      showToast(err.response?.data?.error?.message || 'Could not create account')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Seo title="Order Confirmed" />
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-leaf/15 text-leaf">
              <CheckCircle2 className="h-7 w-7" />
            </span>
            <div>
              <h1 className="text-2xl font-extrabold text-forest sm:text-3xl">Order Confirmed!</h1>
              <p className="text-sm text-ink-muted">
                Order <span className="font-bold text-forest">{order.orderNumber}</span> · Total{' '}
                <span className="font-bold text-forest">{formatInrExact(order.pricing?.totalPaise)}</span>
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-xl bg-canvas p-4 text-sm">
            <p className="font-bold text-forest">Shipping to {order.shippingAddress?.fullName}</p>
            <p className="mt-1 text-ink-muted">
              {order.shippingAddress?.line1}, {order.shippingAddress?.city},{' '}
              {order.shippingAddress?.state} – {order.shippingAddress?.pincode}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Phone: {order.shippingAddress?.phone}
            </p>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              as={Link}
              to={`/track-order?orderNumber=${encodeURIComponent(order.orderNumber)}`}
              variant="forest"
            >
              Track Order
            </Button>
            <Button as={Link} to="/shop" variant="outline">
              Continue Shopping
            </Button>
          </div>
        </div>

        {order.isGuest && order.guestEmail && !claimed ? (
          <form
            className="mt-6 space-y-3 rounded-2xl border border-line bg-white p-6"
            onSubmit={(e) => {
              e.preventDefault()
              claim()
            }}
          >
            <h2 className="text-lg font-extrabold text-forest">
              Create an account to save & manage this order
            </h2>
            <p className="text-sm text-ink-muted">{order.guestEmail}</p>
            <input
              type="password"
              required
              minLength={8}
              className="min-h-11 w-full rounded-lg border border-line px-3 text-sm"
              placeholder="Choose a password (min 8 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button type="submit" variant="forest" disabled={busy}>
              {busy ? 'Saving…' : 'Create Account'}
            </Button>
          </form>
        ) : null}
      </div>
    </>
  )
}

export function AccountPage() {
  const user = useAuthStore((s) => s.user)
  const accessToken = useAuthStore((s) => s.accessToken)
  const setSession = useAuthStore((s) => s.setSession)
  const clearSession = useAuthStore((s) => s.clearSession)
  const showToast = useUiStore((s) => s.showToast)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') || 'orders'
  const [statusFilter, setStatusFilter] = useState('')

  const [profileName, setProfileName] = useState(user?.name || '')
  const [profilePhone, setProfilePhone] = useState(user?.phone || '')
  const [profileBusy, setProfileBusy] = useState(false)

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' })
  const [pwBusy, setPwBusy] = useState(false)

  useEffect(() => {
    setProfileName(user?.name || '')
    setProfilePhone(user?.phone || '')
  }, [user?.name, user?.phone])

  const { data: orders = [], isLoading: ordersLoading } = useQuery({
    queryKey: ['my-orders'],
    queryFn: async () => (await api.get('/orders')).data.data,
    enabled: Boolean(user),
  })

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications', user?.id],
    queryFn: async () => (await api.get('/notifications')).data.data,
    enabled: Boolean(user),
  })

  if (!user) return <Navigate to="/login" replace />

  const filteredOrders = statusFilter
    ? orders.filter((o) => o.status === statusFilter)
    : orders

  async function saveProfile(e) {
    e.preventDefault()
    try {
      setProfileBusy(true)
      const { data } = await api.patch('/auth/me', {
        name: profileName.trim(),
        phone: profilePhone.trim() || undefined,
      })
      setSession(data.data.user, accessToken)
      showToast('Profile updated')
    } catch (err) {
      showToast(err.response?.data?.error?.message || 'Could not update profile')
    } finally {
      setProfileBusy(false)
    }
  }

  async function updatePassword(e) {
    e.preventDefault()
    try {
      setPwBusy(true)
      await api.patch('/auth/me/password', pwForm)
      setPwForm({ currentPassword: '', newPassword: '' })
      showToast('Password updated')
    } catch (err) {
      showToast(err.response?.data?.error?.message || 'Could not update password')
    } finally {
      setPwBusy(false)
    }
  }

  async function markNotifRead(n) {
    if (n.status !== 'read') {
      try {
        await api.post(`/notifications/${n.id}/read`)
        qc.invalidateQueries({ queryKey: ['notifications', user?.id] })
      } catch {}
    }
    if (n.data?.orderId) navigate(`/account/orders/${n.data.orderId}`)
  }

  return (
    <>
      <Seo title="My Account" />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-white p-5 sm:p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-leaf">Customer Account</p>
            <h1 className="mt-1 text-2xl font-extrabold text-forest sm:text-3xl">
              Hello, {user.name}
            </h1>
            <p className="text-sm text-ink-muted">
              {user.email}
              {user.phone ? ` · ${user.phone}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button as={Link} to="/account/addresses" variant="outline" size="sm">
              <MapPin className="h-4 w-4" /> Addresses
            </Button>
            <Button as={Link} to="/wishlist" variant="outline" size="sm">
              Wishlist
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                try {
                  await api.post('/auth/logout')
                } catch {}
                clearSession()
                qc.clear()
                navigate('/')
              }}
            >
              Logout
            </Button>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2 border-b border-line pb-3">
          {[
            { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
            { id: 'profile', label: 'Profile & Security', icon: UserIcon },
            {
              id: 'notifications',
              label: `Notifications (${notifications.filter((n) => n.status !== 'read').length})`,
              icon: Bell,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSearchParams({ tab: tab.id })}
              className={cn(
                'inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition',
                activeTab === tab.id
                  ? 'bg-forest text-white'
                  : 'bg-white text-ink-muted border border-line hover:text-forest',
              )}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'orders' ? (
          <div className="mt-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-extrabold text-forest">Order History</h2>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="min-h-10 rounded-lg border border-line bg-white px-3 text-sm font-semibold"
              >
                <option value="">All statuses</option>
                <option value="pending_payment">Pending payment</option>
                <option value="paid">Paid</option>
                <option value="confirmed">Confirmed</option>
                <option value="shipped">Shipped</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            {ordersLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-24 animate-pulse rounded-2xl bg-line/60" />
                ))}
              </div>
            ) : filteredOrders.length > 0 ? (
              <div className="space-y-3">
                {filteredOrders.map((o) => (
                  <Link
                    key={o.id}
                    to={`/account/orders/${o.id}`}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-white p-4 transition hover:border-leaf/50 hover:shadow-sm"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-extrabold text-forest">{o.orderNumber}</span>
                        <StatusPill status={o.status} />
                      </div>
                      <p className="mt-1 text-xs text-ink-muted">
                        Placed {new Date(o.createdAt).toLocaleDateString('en-IN')} ·{' '}
                        {o.itemCount || o.items?.length || 0} pack(s) ·{' '}
                        <span className="uppercase">{o.paymentMethod || 'prepaid'}</span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-base font-extrabold text-forest tabular">
                        {formatInrExact(o.pricing?.totalPaise)}
                      </p>
                      <span className="text-xs font-bold text-leaf">View Details →</span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center">
                <p className="font-bold text-forest">No orders match this view.</p>
                <Button as={Link} to="/shop" variant="forest" className="mt-4">
                  Shop Seeds
                </Button>
              </div>
            )}
          </div>
        ) : null}

        {activeTab === 'profile' ? (
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <form
              onSubmit={saveProfile}
              className="space-y-4 rounded-2xl border border-line bg-white p-6"
            >
              <h2 className="text-xl font-extrabold text-forest">Profile Details</h2>
              <label className="block text-sm">
                <span className="font-semibold text-forest">Full Name</span>
                <input
                  required
                  minLength={2}
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-lg border border-line px-3 text-sm"
                />
              </label>
              <label className="block text-sm">
                <span className="font-semibold text-forest">Email Address</span>
                <input
                  disabled
                  value={user.email}
                  className="mt-1 min-h-11 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink-muted"
                />
              </label>
              <label className="block text-sm">
                <span className="font-semibold text-forest">Mobile Number</span>
                <input
                  inputMode="tel"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="mt-1 min-h-11 w-full rounded-lg border border-line px-3 text-sm"
                />
              </label>
              <Button type="submit" variant="forest" disabled={profileBusy}>
                {profileBusy ? 'Saving…' : 'Save Changes'}
              </Button>
            </form>

            <form
              onSubmit={updatePassword}
              className="space-y-4 rounded-2xl border border-line bg-white p-6"
            >
              <h2 className="text-xl font-extrabold text-forest">Change Password</h2>
              <label className="block text-sm">
                <span className="font-semibold text-forest">Current Password</span>
                <input
                  type="password"
                  required
                  value={pwForm.currentPassword}
                  onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                  className="mt-1 min-h-11 w-full rounded-lg border border-line px-3 text-sm"
                />
              </label>
              <label className="block text-sm">
                <span className="font-semibold text-forest">New Password (min 8 chars)</span>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={pwForm.newPassword}
                  onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                  className="mt-1 min-h-11 w-full rounded-lg border border-line px-3 text-sm"
                />
              </label>
              <Button type="submit" variant="outline" disabled={pwBusy}>
                {pwBusy ? 'Updating…' : 'Update Password'}
              </Button>
            </form>
          </div>
        ) : null}

        {activeTab === 'notifications' ? (
          <div className="mt-6 space-y-3">
            <h2 className="text-xl font-extrabold text-forest">Notifications</h2>
            {notifications.length > 0 ? (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => markNotifRead(n)}
                  className={cn(
                    'flex w-full items-center justify-between gap-4 rounded-2xl border p-4 text-left transition',
                    n.status !== 'read'
                      ? 'border-leaf/40 bg-leaf/5'
                      : 'border-line bg-white hover:bg-canvas',
                  )}
                >
                  <div>
                    <p className="font-bold text-forest">{n.title}</p>
                    <p className="mt-0.5 text-sm text-ink-muted">{n.body}</p>
                  </div>
                  <span className="shrink-0 text-xs text-ink-muted">
                    {new Date(n.createdAt).toLocaleDateString('en-IN')}
                  </span>
                </button>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center text-ink-muted">
                No notifications yet.
              </div>
            )}
          </div>
        ) : null}
      </div>
    </>
  )
}

export function OrderDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const showToast = useUiStore((s) => s.showToast)
  const openCartDrawer = useUiStore((s) => s.openCartDrawer)
  const applyServerCart = useCartStore((s) => s.applyServerCart)

  const [busy, setBusy] = useState(false)
  const [reorderBusy, setReorderBusy] = useState(false)

  const { data: order, refetch, isError } = useQuery({
    queryKey: ['order', id],
    queryFn: async () => (await api.get(`/orders/${id}`)).data.data,
    enabled: Boolean(user && id),
  })

  if (!user) return <Navigate to="/login" replace />
  if (isError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-extrabold text-forest">Order not found</h1>
        <Button as={Link} to="/account" variant="forest" className="mt-4">
          Back to Orders
        </Button>
      </div>
    )
  }
  if (!order) return <div className="p-10 text-center text-ink-muted">Loading order details…</div>

  const canCancel =
    order.status === 'pending_payment' ||
    (order.paymentMethod === 'cod' && order.status === 'confirmed')

  async function retryPay() {
    try {
      setBusy(true)
      if (!order.payment) throw new Error('Payment is no longer pending')
      if (order.payment.mock) {
        await api.post('/payments/verify', { orderId: order.id })
      } else {
        await openRazorpayCheckout({
          payment: order.payment,
          order,
          prefill: { name: user.name, email: user.email, contact: user.phone },
          onSuccess: (response) => verifyPayment(order, response),
        })
      }
      await refetch()
      qc.invalidateQueries({ queryKey: ['my-orders'] })
      showToast('Payment updated')
    } catch (err) {
      showToast(err.response?.data?.error?.message || err.message || 'Could not retry payment')
    } finally {
      setBusy(false)
    }
  }

  async function cancelOrder() {
    try {
      setBusy(true)
      await api.post(`/orders/${order.id}/cancel`)
      await refetch()
      qc.invalidateQueries({ queryKey: ['my-orders'] })
      showToast('Order cancelled')
    } catch (err) {
      showToast(err.response?.data?.error?.message || 'Could not cancel order')
    } finally {
      setBusy(false)
    }
  }

  async function reorderAll() {
    try {
      setReorderBusy(true)
      let latestCart = null
      let addedCount = 0
      for (const item of order.items || []) {
        if (!item.variantId) continue
        try {
          const { data } = await api.post('/cart/items', {
            variantId: item.variantId,
            quantity: item.quantity || 1,
          })
          latestCart = data.data
          addedCount += 1
        } catch {}
      }
      if (latestCart) applyServerCart(latestCart)
      if (addedCount > 0) {
        showToast(`Added ${addedCount} seed pack(s) to cart`)
        openCartDrawer()
      } else {
        showToast('Items are currently unavailable for quick reorder')
        navigate('/shop')
      }
    } finally {
      setReorderBusy(false)
    }
  }

  return (
    <>
      <Seo title={order.orderNumber} />
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2">
          <Link to="/account" className="text-sm font-bold text-leaf hover:text-forest">
            ← Back to Orders
          </Link>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print Invoice
            </Button>
            <Button variant="forest" size="sm" disabled={reorderBusy} onClick={reorderAll}>
              <RotateCcw className="h-4 w-4" /> {reorderBusy ? 'Adding…' : 'Reorder Items'}
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-line bg-white p-5">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-extrabold text-forest sm:text-3xl">{order.orderNumber}</h1>
              <StatusPill status={order.status} />
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              Placed on {new Date(order.createdAt).toLocaleString('en-IN')} · Payment:{' '}
              <span className="font-semibold uppercase">{order.paymentMethod || 'prepaid'}</span>
            </p>
          </div>
          <div className="no-print flex flex-wrap gap-2">
            {order.status === 'pending_payment' ? (
              <Button variant="forest" size="sm" disabled={busy} onClick={retryPay}>
                {busy ? 'Opening payment…' : 'Retry Payment'}
              </Button>
            ) : null}
            {canCancel ? (
              <Button variant="outline" size="sm" disabled={busy} onClick={cancelOrder}>
                Cancel Order
              </Button>
            ) : null}
          </div>
        </div>

        <div className="mt-6">
          <OrderTimeline order={order} />
        </div>

        {order.tracking?.awb ? (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-leaf/30 bg-leaf/5 p-4">
            <div className="flex items-center gap-3">
              <Truck className="h-5 w-5 text-forest" />
              <div className="text-sm">
                <p className="font-bold text-forest">
                  Shipped via {order.tracking.carrier || 'Courier Partner'}
                </p>
                <p className="text-xs text-ink-muted">AWB: {order.tracking.awb}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  try {
                    await navigator.clipboard?.writeText(order.tracking.awb)
                    showToast('AWB copied')
                  } catch {}
                }}
              >
                <Copy className="h-3.5 w-3.5" /> Copy AWB
              </Button>
              {order.tracking.url ? (
                <Button as="a" href={order.tracking.url} target="_blank" rel="noreferrer" variant="forest" size="sm">
                  Track Parcel →
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="mt-6 grid gap-6 md:grid-cols-[1fr_320px]">
          <div className="rounded-2xl border border-line bg-white p-5">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-forest">
              <ShoppingBag className="h-5 w-5 text-leaf" />
              Ordered Items ({order.items?.length || 0})
            </h2>
            <ul className="mt-4 divide-y divide-line">
              {(order.items || []).map((item, i) => (
                <li key={i} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <img
                    src={item.imageUrl || PLACEHOLDER_IMAGE}
                    alt={item.name}
                    className="h-14 w-14 shrink-0 rounded-lg object-cover bg-canvas"
                    onError={(e) => {
                      if (e.currentTarget.dataset.fallback) return
                      e.currentTarget.dataset.fallback = '1'
                      e.currentTarget.src = PLACEHOLDER_IMAGE
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    {item.slug ? (
                      <Link
                        to={`/product/${item.slug}`}
                        className="line-clamp-1 font-bold text-forest hover:text-leaf"
                      >
                        {item.name}
                      </Link>
                    ) : (
                      <p className="font-bold text-forest">{item.name}</p>
                    )}
                    <p className="text-xs text-ink-muted">
                      {item.packLabel} × {item.quantity} ({formatInrExact(item.unitPricePaise)} each)
                    </p>
                  </div>
                  <span className="shrink-0 font-bold text-forest tabular">
                    {formatInrExact(item.lineTotalPaise)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl border border-line bg-white p-5 text-sm">
              <h2 className="font-extrabold text-forest">Pricing Breakdown</h2>
              <div className="mt-3 space-y-2">
                <div className="flex justify-between">
                  <span className="text-ink-muted">Subtotal</span>
                  <span className="font-bold tabular">{formatInrExact(order.pricing?.subtotalPaise)}</span>
                </div>
                {order.pricing?.discountPaise > 0 ? (
                  <div className="flex justify-between text-leaf">
                    <span>Discount</span>
                    <span className="font-bold tabular">
                      −{formatInrExact(order.pricing.discountPaise)}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <span className="text-ink-muted">Shipping</span>
                  <span className="font-bold tabular">
                    {order.pricing?.shippingPaise ? formatInrExact(order.pricing.shippingPaise) : 'Free'}
                  </span>
                </div>
                {order.pricing?.taxPaise > 0 ? (
                  <div className="flex justify-between">
                    <span className="text-ink-muted">GST</span>
                    <span className="font-bold tabular">{formatInrExact(order.pricing.taxPaise)}</span>
                  </div>
                ) : null}
                {order.pricing?.codFeePaise > 0 ? (
                  <div className="flex justify-between">
                    <span className="text-ink-muted">COD Fee</span>
                    <span className="font-bold tabular">{formatInrExact(order.pricing.codFeePaise)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between border-t border-line pt-2 text-base font-extrabold text-forest">
                  <span>Total</span>
                  <span className="tabular">{formatInrExact(order.pricing?.totalPaise)}</span>
                </div>
              </div>
            </div>

            {order.shippingAddress ? (
              <div className="rounded-2xl border border-line bg-white p-5 text-sm">
                <h2 className="font-extrabold text-forest">Delivery Address</h2>
                <p className="mt-2 font-bold">{order.shippingAddress.fullName}</p>
                <p className="mt-0.5 text-ink-muted">
                  {order.shippingAddress.line1}
                  {order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ''}
                </p>
                <p className="text-ink-muted">
                  {order.shippingAddress.city}, {order.shippingAddress.state} –{' '}
                  {order.shippingAddress.pincode}
                </p>
                <p className="mt-1 text-xs font-semibold text-forest">
                  Phone: {order.shippingAddress.phone}
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </>
  )
}

export function AddressesPage() {
  const user = useAuthStore((s) => s.user)
  const showToast = useUiStore((s) => s.showToast)
  const qc = useQueryClient()
  const [editingId, setEditingId] = useState(null)
  const [busy, setBusy] = useState(false)

  const form = useForm({
    resolver: zodResolver(addressFormSchema),
    defaultValues: {
      label: 'Farm',
      fullName: '',
      phone: '',
      line1: '',
      line2: '',
      city: '',
      state: '',
      pincode: '',
      isDefault: false,
    },
  })

  const { data: addresses = [] } = useQuery({
    queryKey: ['addresses'],
    queryFn: async () => (await api.get('/me/addresses')).data.data,
    enabled: Boolean(user),
  })

  if (!user) return <Navigate to="/login" replace />

  function startEdit(a) {
    setEditingId(a.id)
    form.reset({
      label: a.label || 'Home',
      fullName: a.fullName || '',
      phone: a.phone || '',
      line1: a.line1 || '',
      line2: a.line2 || '',
      city: a.city || '',
      state: a.state || '',
      pincode: a.pincode || '',
      isDefault: Boolean(a.isDefault),
    })
  }

  function resetForm() {
    setEditingId(null)
    form.reset({
      label: 'Farm',
      fullName: '',
      phone: '',
      line1: '',
      line2: '',
      city: '',
      state: '',
      pincode: '',
      isDefault: false,
    })
  }

  async function onSubmit(values) {
    try {
      setBusy(true)
      if (editingId) {
        await api.patch(`/me/addresses/${editingId}`, values)
        showToast('Address updated')
      } else {
        await api.post('/me/addresses', values)
        showToast('Address saved')
      }
      qc.invalidateQueries({ queryKey: ['addresses'] })
      resetForm()
    } catch (err) {
      showToast(err.response?.data?.error?.message || 'Could not save address')
    } finally {
      setBusy(false)
    }
  }

  async function deleteAddress(id) {
    try {
      await api.delete(`/me/addresses/${id}`)
      qc.invalidateQueries({ queryKey: ['addresses'] })
      if (editingId === id) resetForm()
      showToast('Address deleted')
    } catch (err) {
      showToast(err.response?.data?.error?.message || 'Could not delete address')
    }
  }

  async function makeDefault(id) {
    try {
      await api.post(`/me/addresses/${id}/default`)
      qc.invalidateQueries({ queryKey: ['addresses'] })
      showToast('Default address updated')
    } catch {}
  }

  return (
    <>
      <Seo title="Saved Addresses" />
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
        <Link to="/account" className="text-sm font-bold text-leaf hover:text-forest">
          ← Back to Account
        </Link>
        <h1 className="mt-2 text-2xl font-extrabold text-forest sm:text-3xl">Saved Addresses</h1>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {addresses.map((a) => (
            <div
              key={a.id}
              className={cn(
                'flex flex-col justify-between rounded-2xl border bg-white p-5',
                a.isDefault ? 'border-forest ring-1 ring-forest' : 'border-line',
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-forest">{a.fullName}</span>
                  <div className="flex items-center gap-1.5">
                    {a.label ? (
                      <span className="rounded bg-canvas px-2 py-0.5 text-[11px] font-bold text-ink-muted">
                        {a.label}
                      </span>
                    ) : null}
                    {a.isDefault ? (
                      <span className="rounded bg-leaf/15 px-2 py-0.5 text-[11px] font-bold text-leaf">
                        Default
                      </span>
                    ) : null}
                  </div>
                </div>
                <p className="mt-1.5 text-sm text-ink-muted">
                  {a.line1}
                  {a.line2 ? `, ${a.line2}` : ''}
                </p>
                <p className="text-sm text-ink-muted">
                  {a.city}, {a.state} – {a.pincode}
                </p>
                <p className="mt-1 text-xs font-semibold text-forest">Phone: {a.phone}</p>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <button
                  type="button"
                  onClick={() => startEdit(a)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-forest hover:text-leaf"
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
                {!a.isDefault ? (
                  <button
                    type="button"
                    onClick={() => makeDefault(a.id)}
                    className="ml-2 text-xs font-bold text-leaf hover:underline"
                  >
                    Set as default
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => deleteAddress(a.id)}
                  className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-danger hover:underline"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>

        <form
          className="mt-8 space-y-4 rounded-2xl border border-line bg-white p-6"
          onSubmit={form.handleSubmit(onSubmit)}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-forest">
              {editingId ? 'Edit Address' : 'Add New Address'}
            </h2>
            {editingId ? (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-bold text-ink-muted hover:text-forest"
              >
                Cancel edit
              </button>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field form={form} name="label" label="Label" placeholder="Farm / Home / Shop" />
            <Field form={form} name="fullName" label="Full name" placeholder="Recipient name" />
            <Field form={form} name="phone" label="Phone" inputMode="tel" placeholder="10-digit mobile" />
          </div>
          <Field form={form} name="line1" label="Address line 1" placeholder="House, street or village" />
          <Field form={form} name="line2" label="Landmark (optional)" placeholder="Near primary school" />
          <div className="grid gap-3 sm:grid-cols-3">
            <Field form={form} name="city" label="City / District" placeholder="Pune" />
            <Field form={form} name="state" label="State" placeholder="Maharashtra" />
            <Field form={form} name="pincode" label="PIN code" inputMode="numeric" maxLength={6} placeholder="411001" />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-forest">
            <input type="checkbox" {...form.register('isDefault')} className="h-4 w-4 accent-forest" />
            Set as default delivery address
          </label>

          <Button type="submit" variant="forest" disabled={busy}>
            {busy ? 'Saving…' : editingId ? 'Update Address' : 'Save Address'}
          </Button>
        </form>
      </div>
    </>
  )
}
