import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  BookOpen,
  CheckCircle2,
  FlaskConical,
  Heart,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sprout,
  Star,
  Truck,
} from 'lucide-react'
import { Seo } from '@/components/Seo'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Price } from '@/components/ui/Price'
import { Skeleton } from '@/components/ui/Skeleton'
import { ProductCard } from '@/components/ProductCard'
import {
  fetchConfig,
  fetchCropGuides,
  fetchProduct,
  fetchProductReviews,
  fetchProducts,
  submitProductReview,
} from '@/lib/catalogApi'
import { useAuthStore } from '@/stores/auth'
import {
  useCartStore,
  useRecentlyViewedStore,
  useUiStore,
  useWishlistStore,
} from '@/stores/cart'
import { cn, formatInr } from '@/lib/utils'
import api from '@/lib/api'

const PLACEHOLDER_IMAGE = '/placeholder-seed.svg'

function formatUnitRate(variant) {
  if (!variant?.packQty || !variant?.pricePaise) return null
  if (variant.packUnit === 'g') {
    const perGram = variant.pricePaise / 100 / variant.packQty
    return `₹${perGram.toFixed(1)}/g`
  }
  if (variant.packUnit === 'kg') {
    const perKg = variant.pricePaise / 100 / variant.packQty
    return `₹${Math.round(perKg)}/kg`
  }
  return null
}

function PincodeEstimate({ freeAbovePaise }) {
  const [pin, setPin] = useState(() => localStorage.getItem('tamim-pincode') || '')
  const ready = /^\d{6}$/.test(pin)
  const { data, isFetching, isError } = useQuery({
    queryKey: ['serviceability', pin],
    queryFn: async () => (await api.get(`/shipping/serviceability/${pin}`)).data.data,
    enabled: ready,
  })

  return (
    <div className="mt-6 rounded-2xl border border-line bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-bold text-forest">
          <Truck className="h-4 w-4 text-leaf" />
          Check delivery & COD availability
        </p>
        <span className="text-xs font-semibold text-ink-muted">
          Free ship &gt; {formatInr(freeAbovePaise)}
        </span>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <input
          inputMode="numeric"
          maxLength={6}
          className="min-h-11 w-40 rounded-lg border border-line px-3 text-sm font-semibold tracking-wider"
          placeholder="Enter 6-digit PIN"
          value={pin}
          onChange={(e) => {
            const next = e.target.value.replace(/\D/g, '').slice(0, 6)
            setPin(next)
            if (next.length === 6) localStorage.setItem('tamim-pincode', next)
          }}
        />
        {pin && !ready ? (
          <span className="text-xs text-ink-muted">Enter 6 digits to check</span>
        ) : null}
      </div>
      {ready && isFetching ? <p className="mt-2 text-xs text-ink-muted">Checking PIN code…</p> : null}
      {ready && isError ? <p className="mt-2 text-xs text-danger">Could not check this PIN.</p> : null}
      {data && !data.serviceable ? (
        <p className="mt-2 text-xs font-semibold text-danger">
          Delivery is currently unavailable for PIN {data.pincode}.
        </p>
      ) : null}
      {data?.serviceable ? (
        <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-leaf">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            {data.city ? `${data.city} (${data.pincode}) · ` : ''}
            {data.etdLabel}
            {data.codAvailable ? ' · Cash on Delivery available' : ' · Prepaid only'}
          </span>
        </p>
      ) : null}
    </div>
  )
}

export function ProductPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)

  const { data: product, isError, isLoading } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => fetchProduct(slug),
  })
  const { data: config } = useQuery({ queryKey: ['config'], queryFn: fetchConfig })
  const { data: reviews = [] } = useQuery({
    queryKey: ['reviews', slug],
    queryFn: () => fetchProductReviews(slug),
    enabled: Boolean(product),
  })
  const { data: guides = [] } = useQuery({
    queryKey: ['crop-guides'],
    queryFn: fetchCropGuides,
  })
  const { data: myOrders = [] } = useQuery({
    queryKey: ['my-orders'],
    queryFn: async () => (await api.get('/orders')).data.data,
    enabled: Boolean(user && product),
  })

  const addItem = useCartStore((s) => s.addItem)
  const showToast = useUiStore((s) => s.showToast)
  const openCartDrawer = useUiStore((s) => s.openCartDrawer)
  const toggleWish = useWishlistStore((s) => s.toggle)
  const wished = useWishlistStore((s) => (product ? s.ids.includes(product.id) : false))
  const recordView = useRecentlyViewedStore((s) => s.record)
  const recentlyViewed = useRecentlyViewedStore((s) => s.items)

  const variants = product?.variants || []
  const defaultVariant = useMemo(
    () => variants.find((v) => v.availableQty > 0) || variants[0],
    [variants],
  )
  const [variantId, setVariantId] = useState(null)
  const [qty, setQty] = useState(1)
  const [activeImage, setActiveImage] = useState(0)
  const [adding, setAdding] = useState(false)

  const [reviewRating, setReviewRating] = useState(5)
  const [reviewTitle, setReviewTitle] = useState('')
  const [reviewBody, setReviewBody] = useState('')
  const [reviewBusy, setReviewBusy] = useState(false)
  const [reviewSubmitted, setReviewSubmitted] = useState(false)

  useEffect(() => {
    setActiveImage(0)
    setReviewSubmitted(false)
  }, [slug])

  useEffect(() => {
    if (!defaultVariant) return
    setVariantId(defaultVariant.id)
    setQty(defaultVariant.minOrderQty || 1)
  }, [slug, defaultVariant?.id])

  useEffect(() => {
    if (product?.id) recordView(product)
  }, [product?.id])

  const { data: relatedRes } = useQuery({
    queryKey: ['related', product?.categorySlug],
    queryFn: () => fetchProducts({ category: product.categorySlug, limit: 5 }),
    enabled: Boolean(product?.categorySlug),
  })

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <Skeleton className="h-4 w-48" />
        <div className="mt-6 grid gap-8 lg:grid-cols-2">
          <Skeleton className="aspect-square w-full rounded-2xl" />
          <div className="space-y-4">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-16 w-full" />
            <div className="flex gap-3">
              <Skeleton className="h-16 w-28" />
              <Skeleton className="h-16 w-28" />
            </div>
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
      </div>
    )
  }

  if (isError || !product) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-3xl font-extrabold text-forest">Seed variety not found</h1>
        <p className="mt-3 text-ink-muted">This variety may be out of season or discontinued.</p>
        <Button as={Link} to="/shop" variant="forest" className="mt-6">
          Browse All Seeds
        </Button>
      </div>
    )
  }

  const images = product.images?.length
    ? product.images
    : product.primaryImage
      ? [product.primaryImage]
      : [{ url: PLACEHOLDER_IMAGE, alt: product.name }]
  const heroImage = images[activeImage] || images[0]

  const variant = variants.find((v) => v.id === variantId) || defaultVariant
  const availableQty = variant?.availableQty ?? 0
  const inStock = availableQty > 0
  const lowStock = inStock && availableQty <= 10
  const maxQty = Math.min(availableQty || 1, variant?.maxOrderQty || 99)
  const discountPct =
    variant?.compareAtPaise > variant?.pricePaise
      ? Math.round(((variant.compareAtPaise - variant.pricePaise) / variant.compareAtPaise) * 100)
      : 0

  const related = (relatedRes?.data || []).filter((p) => p.id !== product.id).slice(0, 4)
  const recentOthers = recentlyViewed.filter((p) => p.id !== product.id).slice(0, 4)
  const matchingGuide = guides.find(
    (g) => g.cropType?.toLowerCase() === product.cropType?.toLowerCase(),
  )
  const deliveredOrder = myOrders.find(
    (o) =>
      o.status === 'delivered' &&
      (o.items || []).some((i) => String(i.productId) === String(product.id)),
  )
  const freeAbovePaise = config?.shipping?.freeAbovePaise ?? 150000

  async function handleAddToCart({ buyNow = false } = {}) {
    if (!inStock || !variant) return
    try {
      setAdding(true)
      await addItem(variant, product, qty)
      if (buyNow) {
        navigate('/checkout')
        return
      }
      showToast(`Added ${product.name} (${variant.packLabel})`)
      openCartDrawer()
    } catch (err) {
      showToast(err.response?.data?.error?.message || 'Could not add to cart')
    } finally {
      setAdding(false)
    }
  }

  async function handleShare() {
    const shareUrl = window.location.href
    if (navigator.share) {
      try {
        await navigator.share({ title: product.name, text: product.shortDescription, url: shareUrl })
        return
      } catch {}
    }
    try {
      await navigator.clipboard?.writeText(shareUrl)
      showToast('Product link copied')
    } catch {
      showToast('Copy URL from browser bar to share')
    }
  }

  async function handleReviewSubmit(e) {
    e.preventDefault()
    if (!deliveredOrder) return
    try {
      setReviewBusy(true)
      await submitProductReview({
        productId: product.id,
        orderId: deliveredOrder.id,
        rating: reviewRating,
        title: reviewTitle.trim() || undefined,
        body: reviewBody.trim(),
      })
      setReviewSubmitted(true)
      setReviewTitle('')
      setReviewBody('')
      qc.invalidateQueries({ queryKey: ['reviews', slug] })
      showToast('Review submitted for moderation')
    } catch (err) {
      showToast(err.response?.data?.error?.message || 'Could not submit review')
    } finally {
      setReviewBusy(false)
    }
  }

  return (
    <>
      <Seo title={product.name} description={product.shortDescription} />
      <div className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6 sm:py-10">
        <nav className="truncate text-xs text-ink-muted sm:text-sm">
          <Link to="/" className="hover:text-forest">
            Home
          </Link>{' '}
          /{' '}
          <Link to="/shop" className="hover:text-forest">
            Shop
          </Link>
          {product.categorySlug ? (
            <>
              {' '}
              /{' '}
              <Link to={`/category/${product.categorySlug}`} className="hover:text-forest">
                {product.categoryName || product.cropType}
              </Link>
            </>
          ) : null}{' '}
          / <span className="font-semibold text-forest">{product.name}</span>
        </nav>

        <div className="mt-6 grid gap-8 lg:mt-8 lg:grid-cols-2 lg:gap-12">
          <div>
            <div className="relative aspect-square overflow-hidden rounded-2xl border border-line bg-white">
              <img
                src={heroImage?.url || PLACEHOLDER_IMAGE}
                alt={heroImage?.alt || product.name}
                className="h-full w-full object-cover"
                onError={(e) => {
                  if (e.currentTarget.dataset.fallback) return
                  e.currentTarget.dataset.fallback = '1'
                  e.currentTarget.src = PLACEHOLDER_IMAGE
                }}
              />
              <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                {product.badges?.map((b) => (
                  <Badge key={b} tone={b}>
                    {b}
                  </Badge>
                ))}
                {discountPct > 0 ? (
                  <span className="inline-flex items-center rounded bg-forest px-2.5 py-0.5 text-[11px] font-bold text-gold">
                    {discountPct}% OFF
                  </span>
                ) : null}
              </div>
              <button
                type="button"
                onClick={handleShare}
                aria-label="Share product"
                className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-forest shadow hover:scale-105"
              >
                <Share2 className="h-4 w-4" />
              </button>
            </div>

            {images.length > 1 ? (
              <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
                {images.map((img, i) => (
                  <button
                    key={img.url + i}
                    type="button"
                    onClick={() => setActiveImage(i)}
                    className={cn(
                      'h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition',
                      activeImage === i ? 'border-forest' : 'border-line opacity-70 hover:opacity-100',
                    )}
                  >
                    <img src={img.url || PLACEHOLDER_IMAGE} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-leaf/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-leaf">
                {product.cropType}
                {product.seedVariety ? ` · ${product.seedVariety}` : ''}
              </span>
              {product.averageRating > 0 ? (
                <a
                  href="#reviews"
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-forest hover:text-leaf"
                >
                  <Star className="h-4 w-4 fill-gold text-gold" />
                  <span>{Number(product.averageRating).toFixed(1)}</span>
                  <span className="font-medium text-ink-muted">
                    ({product.reviewCount || reviews.length} verified reviews)
                  </span>
                </a>
              ) : null}
            </div>

            <h1 className="mt-3 text-2xl font-extrabold text-forest sm:text-4xl">{product.name}</h1>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
              {product.shortDescription}
            </p>

            {(product.specifications || []).length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {product.specifications.slice(0, 4).map((s) => (
                  <span
                    key={s.key}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs"
                  >
                    <span className="font-semibold text-ink-muted">{s.key}:</span>
                    <span className="font-bold text-forest">{s.value}</span>
                  </span>
                ))}
              </div>
            ) : null}

            <div className="mt-6">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">
                Select Pack Size
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {variants.map((v) => {
                  const selected = variant?.id === v.id
                  const unitRate = formatUnitRate(v)
                  const vOut = (v.availableQty ?? 0) <= 0
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setVariantId(v.id)
                        setQty(v.minOrderQty || 1)
                      }}
                      className={cn(
                        'flex flex-col items-start rounded-xl border p-3 text-left transition',
                        selected
                          ? 'border-forest bg-forest text-white shadow-sm'
                          : 'border-line bg-white text-ink hover:border-leaf/60',
                        vOut && 'opacity-60',
                      )}
                    >
                      <span className="text-sm font-extrabold">{v.packLabel}</span>
                      <span className={cn('mt-1 text-base font-bold tabular', selected ? 'text-gold' : 'text-forest')}>
                        {formatInr(v.pricePaise)}
                      </span>
                      {unitRate ? (
                        <span className={cn('text-[11px]', selected ? 'text-white/75' : 'text-ink-muted')}>
                          {unitRate} {vOut ? '· Out of stock' : ''}
                        </span>
                      ) : null}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Price
                paise={variant?.pricePaise}
                compareAtPaise={variant?.compareAtPaise}
                size="lg"
                showDiscount
              />
              {!inStock ? (
                <Badge tone="out">Out of stock</Badge>
              ) : lowStock ? (
                <span className="rounded bg-gold/25 px-2.5 py-0.5 text-xs font-bold text-forest">
                  Only {availableQty} packs left
                </span>
              ) : (
                <Badge tone="stock">In stock</Badge>
              )}
            </div>

            <PincodeEstimate freeAbovePaise={freeAbovePaise} />

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center rounded-lg border border-line bg-white">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  className="min-h-11 min-w-11 text-forest hover:bg-canvas"
                  onClick={() => setQty((n) => Math.max(variant?.minOrderQty || 1, n - 1))}
                >
                  <Minus className="mx-auto h-4 w-4" />
                </button>
                <span className="min-w-10 text-center font-bold tabular">{qty}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  className="min-h-11 min-w-11 text-forest hover:bg-canvas"
                  onClick={() => setQty((n) => Math.min(maxQty, n + 1))}
                >
                  <Plus className="mx-auto h-4 w-4" />
                </button>
              </div>

              <Button
                variant="forest"
                className="min-w-0 flex-1 sm:flex-none sm:px-7"
                disabled={!inStock || adding}
                onClick={() => handleAddToCart({ buyNow: false })}
              >
                <ShoppingBag className="h-4 w-4" />
                {inStock ? 'Add to Cart' : 'Out of Stock'}
              </Button>

              <Button
                variant="primary"
                className="min-w-0 flex-1 sm:flex-none"
                disabled={!inStock || adding}
                onClick={() => handleAddToCart({ buyNow: true })}
              >
                Buy Now
              </Button>

              <Button
                variant="outline"
                onClick={() => {
                  toggleWish(product.id)
                  showToast(wished ? 'Removed from wishlist' : 'Saved to wishlist')
                }}
                aria-label="Toggle wishlist"
              >
                <Heart className={cn('h-4 w-4', wished && 'fill-danger text-danger')} />
              </Button>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-2.5 text-xs text-ink-muted sm:grid-cols-3">
              <div className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 border border-line">
                <FlaskConical className="h-4 w-4 shrink-0 text-leaf" />
                <span>Lab-tested lot</span>
              </div>
              <div className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 border border-line">
                <ShieldCheck className="h-4 w-4 shrink-0 text-leaf" />
                <span>Sealed genuine pack</span>
              </div>
              <div className="col-span-2 flex items-center gap-2 rounded-lg bg-white px-3 py-2 border border-line sm:col-span-1">
                <Sprout className="h-4 w-4 shrink-0 text-leaf" />
                <span>GST invoice included</span>
              </div>
            </div>

            {matchingGuide ? (
              <Link
                to={`/crop-guide/${matchingGuide.slug}`}
                className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-leaf/30 bg-leaf/10 p-4 transition hover:bg-leaf/15"
              >
                <div className="flex items-center gap-3">
                  <BookOpen className="h-5 w-5 shrink-0 text-forest" />
                  <div>
                    <p className="text-sm font-extrabold text-forest">{matchingGuide.title}</p>
                    <p className="text-xs text-ink-muted">
                      Read nursery, spacing & harvest tips for {product.cropType}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-xs font-bold text-leaf">Read guide →</span>
              </Link>
            ) : null}
          </div>
        </div>

        <div className="mt-12 grid gap-8 rounded-2xl border border-line bg-white p-6 sm:mt-16 sm:p-8 lg:grid-cols-2">
          <div>
            <h2 className="text-xl font-extrabold text-forest sm:text-2xl">About this variety</h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
              {product.description || product.shortDescription}
            </p>
          </div>
          <div className="overflow-x-auto">
            <h2 className="text-xl font-extrabold text-forest sm:text-2xl">Agronomic Specifications</h2>
            <table className="mt-3 w-full min-w-[16rem] text-sm">
              <tbody>
                <tr className="border-b border-line">
                  <th className="py-3 pr-3 text-left font-bold text-forest">Crop Type</th>
                  <td className="py-3 text-ink-muted">{product.cropType}</td>
                </tr>
                {product.seedVariety ? (
                  <tr className="border-b border-line">
                    <th className="py-3 pr-3 text-left font-bold text-forest">Variety</th>
                    <td className="py-3 text-ink-muted">{product.seedVariety}</td>
                  </tr>
                ) : null}
                {(product.specifications || []).map((row) => (
                  <tr key={row.key} className="border-b border-line">
                    <th className="py-3 pr-3 text-left font-bold text-forest">{row.key}</th>
                    <td className="py-3 text-ink-muted">{row.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <section id="reviews" className="mt-12 scroll-mt-24 sm:mt-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-extrabold text-forest sm:text-2xl">
                Farmer Reviews ({reviews.length})
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                Verified harvest feedback from growers who ordered this seed variety
              </p>
            </div>
            {product.averageRating > 0 ? (
              <div className="flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2">
                <Star className="h-5 w-5 fill-gold text-gold" />
                <span className="text-xl font-extrabold text-forest">
                  {Number(product.averageRating).toFixed(1)}
                </span>
                <span className="text-sm text-ink-muted">/ 5</span>
              </div>
            ) : null}
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
            <div className="space-y-3">
              {reviews.length > 0 ? (
                reviews.map((r) => (
                  <div key={r.id} className="rounded-2xl border border-line bg-white p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {Array.from({ length: 5 }).map((_, idx) => (
                          <Star
                            key={idx}
                            className={cn(
                              'h-4 w-4',
                              idx < r.rating ? 'fill-gold text-gold' : 'text-line',
                            )}
                          />
                        ))}
                      </div>
                      <span className="text-xs text-ink-muted">
                        {r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-IN') : ''}
                      </span>
                    </div>
                    {r.title ? <p className="mt-2 font-bold text-forest">{r.title}</p> : null}
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{r.body}</p>
                    <p className="mt-3 text-xs font-bold text-leaf">
                      {r.userName} · Verified Buyer
                    </p>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-line bg-white p-8 text-center">
                  <p className="font-bold text-forest">No published reviews yet</p>
                  <p className="mt-1 text-sm text-ink-muted">
                    Verified buyers can share germination and harvest feedback after delivery.
                  </p>
                </div>
              )}
            </div>

            <div className="h-fit rounded-2xl border border-line bg-white p-5">
              <h3 className="text-lg font-extrabold text-forest">Write a Review</h3>
              {reviewSubmitted ? (
                <p className="mt-3 rounded-xl bg-leaf/10 p-4 text-sm font-semibold text-leaf">
                  Thank you! Your review has been submitted and will appear once approved.
                </p>
              ) : deliveredOrder ? (
                <form onSubmit={handleReviewSubmit} className="mt-4 space-y-3">
                  <div>
                    <p className="text-xs font-bold text-ink-muted">Your Rating</p>
                    <div className="mt-1.5 flex gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setReviewRating(star)}
                          className="p-1"
                          aria-label={`Rate ${star} stars`}
                        >
                          <Star
                            className={cn(
                              'h-6 w-6 transition',
                              star <= reviewRating ? 'fill-gold text-gold' : 'text-line',
                            )}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="block text-sm">
                    <span className="font-semibold text-forest">Headline</span>
                    <input
                      value={reviewTitle}
                      onChange={(e) => setReviewTitle(e.target.value)}
                      placeholder="e.g. Great germination rate"
                      className="mt-1 min-h-10 w-full rounded-lg border border-line px-3 text-sm"
                    />
                  </label>
                  <label className="block text-sm">
                    <span className="font-semibold text-forest">Your Experience</span>
                    <textarea
                      required
                      minLength={5}
                      value={reviewBody}
                      onChange={(e) => setReviewBody(e.target.value)}
                      placeholder="Share germination, vigour, or yield details..."
                      className="mt-1 min-h-24 w-full rounded-lg border border-line px-3 py-2 text-sm"
                    />
                  </label>
                  <Button type="submit" variant="forest" className="w-full" disabled={reviewBusy}>
                    {reviewBusy ? 'Submitting…' : 'Submit Review'}
                  </Button>
                </form>
              ) : user ? (
                <p className="mt-3 text-sm text-ink-muted">
                  Only customers with a delivered order containing this variety can post a verified
                  review.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  <p className="text-sm text-ink-muted">
                    Sign in to review seeds from your delivered orders.
                  </p>
                  <Button
                    as={Link}
                    to={`/login?next=${encodeURIComponent(`/product/${product.slug}#reviews`)}`}
                    variant="outline"
                    size="sm"
                  >
                    Sign in to review
                  </Button>
                </div>
              )}
            </div>
          </div>
        </section>

        {related.length ? (
          <section className="mt-12 sm:mt-16">
            <h2 className="text-xl font-extrabold text-forest sm:text-2xl">Related Seeds</h2>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        ) : null}

        {recentOthers.length ? (
          <section className="mt-12 sm:mt-16">
            <h2 className="text-xl font-extrabold text-forest sm:text-2xl">Recently Viewed</h2>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {recentOthers.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <div className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 py-3 shadow-lg backdrop-blur sm:hidden pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-ink-muted">{variant?.packLabel}</p>
            <p className="text-lg font-extrabold text-forest tabular">{formatInr(variant?.pricePaise)}</p>
          </div>
          <Button
            variant="forest"
            className="shrink-0 px-5"
            disabled={!inStock || adding}
            onClick={() => handleAddToCart({ buyNow: false })}
          >
            <ShoppingBag className="h-4 w-4" />
            {inStock ? 'Add to Cart' : 'Out of Stock'}
          </Button>
        </div>
      </div>
    </>
  )
}
