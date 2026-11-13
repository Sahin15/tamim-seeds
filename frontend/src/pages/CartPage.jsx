import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Minus, Plus, ShieldCheck, Sprout, Tag, Trash2, Truck } from 'lucide-react'
import { Seo } from '@/components/Seo'
import { Button } from '@/components/ui/Button'
import { Price } from '@/components/ui/Price'
import { useCartStore, useUiStore } from '@/stores/cart'
import { formatInr, formatInrExact } from '@/lib/utils'
import api from '@/lib/api'
import { fetchActiveOffers, fetchConfig } from '@/lib/catalogApi'

const PLACEHOLDER_IMAGE = '/placeholder-seed.svg'

export function CartPage() {
  const navigate = useNavigate()
  const items = useCartStore((s) => s.items)
  const setQuantity = useCartStore((s) => s.setQuantity)
  const removeItem = useCartStore((s) => s.removeItem)
  const subtotalPaise = items.reduce((sum, i) => sum + i.pricePaise * i.quantity, 0)
  const couponCode = useCartStore((s) => s.couponCode)
  const setCouponCode = useCartStore((s) => s.setCouponCode)
  const clearCoupon = useCartStore((s) => s.clearCoupon)
  const showToast = useUiStore((s) => s.showToast)

  const [codeInput, setCodeInput] = useState(couponCode || '')
  const [pricing, setPricing] = useState(null)
  const [couponBusy, setCouponBusy] = useState(false)
  const [couponError, setCouponError] = useState('')

  const { data: config } = useQuery({ queryKey: ['config'], queryFn: fetchConfig })
  const { data: offers = [] } = useQuery({
    queryKey: ['active-offers'],
    queryFn: fetchActiveOffers,
  })

  const freeAbovePaise = config?.shipping?.freeAbovePaise ?? 150000
  const itemsKey = items.map((i) => `${i.variantId}:${i.quantity}`).join(',')

  useEffect(() => {
    setCodeInput(couponCode || '')
  }, [couponCode])

  useEffect(() => {
    if (!items.length) {
      setPricing(null)
      return undefined
    }
    refreshQuote(couponCode || '').catch(() => {})
    return undefined
  }, [itemsKey])

  async function refreshQuote(code) {
    const { data } = await api.post('/cart/quote', {
      items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      couponCode: code || undefined,
    })
    setPricing(data.data.pricing)
    if (data.data.couponError) {
      setCouponError(data.data.couponError)
      clearCoupon()
    } else {
      setCouponError('')
      if (data.data.couponCode) setCouponCode(data.data.couponCode)
    }
    return data.data
  }

  async function applyCouponWithCode(rawCode) {
    const code = String(rawCode || '').trim().toUpperCase()
    if (!code) return
    setCodeInput(code)
    try {
      setCouponBusy(true)
      setCouponCode(code)
      const quoted = await refreshQuote(code)
      if (quoted.couponError) showToast(quoted.couponError)
      else showToast(`Coupon ${code} applied`)
    } catch (err) {
      showToast(err.response?.data?.error?.message || 'Invalid coupon')
    } finally {
      setCouponBusy(false)
    }
  }

  async function removeCoupon() {
    clearCoupon()
    setCodeInput('')
    setCouponError('')
    try {
      await api.delete('/cart/coupon')
      if (items.length) await refreshQuote('')
    } catch {}
    showToast('Coupon removed')
  }

  const activeSubtotal = pricing?.subtotalPaise ?? subtotalPaise
  const shippingPaise = pricing?.shippingPaise
  const discountPaise = pricing?.discountPaise || 0
  const taxPaise = pricing?.taxPaise || 0
  const totalPaise = pricing?.totalPaise
  const quoteReady = Boolean(pricing)

  const mrpSavingsPaise = items.reduce((sum, i) => {
    const extra = i.compareAtPaise && i.compareAtPaise > i.pricePaise ? i.compareAtPaise - i.pricePaise : 0
    return sum + extra * i.quantity
  }, 0)
  const totalSavingsPaise = mrpSavingsPaise + discountPaise

  const remainingForFree = Math.max(0, freeAbovePaise - Math.max(0, activeSubtotal - discountPaise))
  const shippingPct = Math.min(
    100,
    Math.round((Math.max(0, activeSubtotal - discountPaise) / Math.max(1, freeAbovePaise)) * 100),
  )

  return (
    <>
      <Seo title="Cart" />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-forest sm:text-3xl">Your Seed Cart</h1>
            <p className="mt-1 text-sm text-ink-muted">
              {items.length ? `${items.reduce((n, i) => n + i.quantity, 0)} packs selected` : 'No items yet'}
            </p>
          </div>
          <Link to="/shop" className="text-sm font-bold text-leaf hover:text-forest">
            ← Continue Shopping
          </Link>
        </div>

        {offers.length ? (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-ink-muted">
              <Tag className="h-3.5 w-3.5 text-leaf" /> Available offers:
            </span>
            {offers.slice(0, 4).map((o) => (
              <button
                key={o.id}
                type="button"
                disabled={couponBusy}
                className="shrink-0 rounded-full border border-gold/50 bg-gold/15 px-3 py-1.5 text-xs font-bold text-forest transition hover:bg-gold/30"
                onClick={() => applyCouponWithCode(o.code)}
              >
                Apply {o.code} · {o.label}
              </button>
            ))}
          </div>
        ) : null}

        {items.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-line bg-white p-10 text-center sm:mt-10 sm:p-14">
            <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-canvas text-leaf">
              <Sprout className="h-7 w-7" />
            </span>
            <p className="mt-4 text-lg font-extrabold text-forest sm:text-xl">Your cart is empty</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">
              Add certified vegetable, herb, fruit, or flower seeds to see live GST and PIN-code delivery estimates.
            </p>
            <Button as={Link} to="/shop" className="mt-6 w-full sm:w-auto" variant="forest">
              Browse Seeds
            </Button>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 sm:mt-8 lg:grid-cols-[1fr_360px] lg:gap-8">
            <div className="space-y-4">
              <div className="rounded-2xl border border-line bg-surface p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-forest">
                  <Truck className="h-4 w-4 text-leaf" />
                  {remainingForFree === 0 ? (
                    <span>Congratulations! You qualify for Free Pan-India Shipping.</span>
                  ) : (
                    <span>
                      Add <span className="text-leaf">{formatInr(remainingForFree)}</span> more to unlock{' '}
                      <span className="text-leaf">Free Shipping</span>
                    </span>
                  )}
                </div>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-canvas">
                  <div
                    className="h-full rounded-full bg-leaf transition-all duration-300"
                    style={{ width: `${shippingPct}%` }}
                  />
                </div>
              </div>

              <div className="space-y-3">
                {items.map((item) => (
                  <div
                    key={item.variantId}
                    className="flex gap-3 rounded-2xl border border-line bg-white p-3.5 sm:gap-4 sm:p-4"
                  >
                    <Link
                      to={`/product/${item.slug}`}
                      className="h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-canvas sm:h-28 sm:w-24"
                    >
                      <img
                        src={item.imageUrl || PLACEHOLDER_IMAGE}
                        alt={item.name}
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          if (e.currentTarget.dataset.fallback) return
                          e.currentTarget.dataset.fallback = '1'
                          e.currentTarget.src = PLACEHOLDER_IMAGE
                        }}
                      />
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            to={`/product/${item.slug}`}
                            className="line-clamp-2 text-sm font-bold text-forest hover:text-leaf sm:text-base"
                          >
                            {item.name}
                          </Link>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                            <span className="rounded bg-canvas px-2 py-0.5 font-semibold text-forest">
                              Pack: {item.packLabel}
                            </span>
                            <span className="tabular">{formatInrExact(item.pricePaise)} / pack</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="shrink-0 rounded-lg p-1.5 text-ink-muted hover:bg-canvas hover:text-danger"
                          onClick={async () => {
                            try {
                              await removeItem(item.variantId)
                              showToast('Item removed')
                            } catch (err) {
                              showToast(err.response?.data?.error?.message || 'Could not remove item')
                            }
                          }}
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                        <div className="inline-flex items-center rounded-lg border border-line bg-canvas/50">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            className="min-h-10 min-w-10 text-forest hover:bg-canvas"
                            onClick={async () => {
                              try {
                                await setQuantity(item.variantId, item.quantity - 1)
                              } catch (err) {
                                showToast(err.response?.data?.error?.message || 'Could not update quantity')
                              }
                            }}
                          >
                            <Minus className="mx-auto h-4 w-4" />
                          </button>
                          <span className="min-w-8 text-center text-sm font-bold tabular">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            className="min-h-10 min-w-10 text-forest hover:bg-canvas"
                            onClick={async () => {
                              try {
                                await setQuantity(item.variantId, item.quantity + 1)
                              } catch (err) {
                                showToast(err.response?.data?.error?.message || 'Could not update quantity')
                              }
                            }}
                          >
                            <Plus className="mx-auto h-4 w-4" />
                          </button>
                        </div>
                        <Price
                          paise={item.pricePaise * item.quantity}
                          compareAtPaise={
                            item.compareAtPaise ? item.compareAtPaise * item.quantity : undefined
                          }
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <aside className="h-fit rounded-2xl border border-line bg-white p-5 lg:sticky lg:top-24">
              <h2 className="text-lg font-extrabold text-forest sm:text-xl">Order Summary</h2>

              <form
                className="mt-4 space-y-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  applyCouponWithCode(codeInput)
                }}
              >
                <label className="block text-xs font-bold uppercase tracking-wider text-ink-muted">
                  Promo / Coupon Code
                </label>
                <div className="flex gap-2">
                  <input
                    className="min-h-10 min-w-0 flex-1 rounded-lg border border-line px-3 text-sm font-semibold uppercase"
                    placeholder="e.g. TAMIM10"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  />
                  <Button
                    type="submit"
                    variant="outline"
                    className="shrink-0"
                    disabled={couponBusy || !codeInput.trim()}
                  >
                    {couponBusy ? '…' : 'Apply'}
                  </Button>
                </div>
                {couponCode ? (
                  <button
                    type="button"
                    className="text-xs font-bold text-leaf hover:underline"
                    onClick={removeCoupon}
                  >
                    Remove {couponCode}
                  </button>
                ) : null}
                {couponError ? <p className="text-xs font-semibold text-danger">{couponError}</p> : null}
              </form>

              <div className="mt-5 space-y-2.5 border-t border-line pt-4 text-sm">
                {!quoteReady ? (
                  <div className="space-y-2">
                    <div className="h-4 animate-pulse rounded bg-line" />
                    <div className="h-4 w-2/3 animate-pulse rounded bg-line" />
                    <div className="h-6 animate-pulse rounded bg-line" />
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Subtotal</span>
                      <span className="font-bold tabular">{formatInrExact(activeSubtotal)}</span>
                    </div>
                    {discountPaise > 0 ? (
                      <div className="flex justify-between text-leaf">
                        <span>Coupon discount {couponCode ? `(${couponCode})` : ''}</span>
                        <span className="font-bold tabular">−{formatInrExact(discountPaise)}</span>
                      </div>
                    ) : null}
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Estimated shipping</span>
                      <span className="font-bold tabular">
                        {shippingPaise ? formatInrExact(shippingPaise) : 'Free'}
                      </span>
                    </div>
                    {taxPaise > 0 ? (
                      <div className="flex justify-between">
                        <span className="text-ink-muted">GST (included/applicable)</span>
                        <span className="font-bold tabular">{formatInrExact(taxPaise)}</span>
                      </div>
                    ) : null}
                    <div className="flex justify-between border-t border-line pt-3 text-base">
                      <span className="font-extrabold text-forest">Total</span>
                      <span className="font-extrabold text-forest tabular">
                        {formatInrExact(totalPaise)}
                      </span>
                    </div>
                  </>
                )}
              </div>

              {totalSavingsPaise > 0 ? (
                <div className="mt-4 rounded-xl bg-leaf/10 px-3 py-2 text-center text-xs font-bold text-leaf">
                  You save {formatInrExact(totalSavingsPaise)} on this order!
                </div>
              ) : null}

              <Button
                variant="forest"
                className="mt-5 w-full"
                onClick={() => navigate('/checkout')}
              >
                Proceed to Checkout <ArrowRight className="h-4 w-4" />
              </Button>

              <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-ink-muted">
                <ShieldCheck className="h-4 w-4 shrink-0 text-leaf" />
                <span>Secure Razorpay UPI/Cards & COD supported</span>
              </p>
            </aside>
          </div>
        )}
      </div>
    </>
  )
}
