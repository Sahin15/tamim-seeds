import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Heart, ShoppingBag, Star } from 'lucide-react'
import { Price } from '@/components/ui/Price'
import { Badge } from '@/components/ui/Badge'
import { useCartStore, useUiStore, useWishlistStore } from '@/stores/cart'
import { cn } from '@/lib/utils'

const PLACEHOLDER_IMAGE = '/placeholder-seed.svg'

export function ProductCard({ product, className }) {
  const addItem = useCartStore((s) => s.addItem)
  const showToast = useUiStore((s) => s.showToast)
  const openCartDrawer = useUiStore((s) => s.openCartDrawer)
  const toggleWish = useWishlistStore((s) => s.toggle)
  const wished = useWishlistStore((s) => s.ids.includes(product.id))

  const variants = product.variants?.length
    ? product.variants
    : product.defaultVariant
      ? [product.defaultVariant]
      : []

  const preferredVariant =
    variants.find((v) => (v.availableQty ?? 1) > 0) || variants[0] || product.defaultVariant

  const [selectedVariantId, setSelectedVariantId] = useState(preferredVariant?.id || null)
  const [adding, setAdding] = useState(false)
  const [justAdded, setJustAdded] = useState(false)

  useEffect(() => {
    setSelectedVariantId(preferredVariant?.id || null)
  }, [product.id, preferredVariant?.id])

  const variant =
    variants.find((v) => v.id === selectedVariantId) || preferredVariant || product.defaultVariant

  const image = product.primaryImage || product.images?.[0]
  const badge = product.badges?.[0]
  const activePrice = variant?.pricePaise ?? product.priceFromPaise ?? 0
  const activeCompare = variant?.compareAtPaise ?? product.compareAtPaise ?? 0
  const discountPct =
    activeCompare > activePrice ? Math.round(((activeCompare - activePrice) / activeCompare) * 100) : 0
  const inStock =
    variant != null
      ? (variant.availableQty ?? (product.inStock === false ? 0 : 1)) > 0
      : Boolean(product.inStock)
  const rating = Number(product.averageRating || 0)
  const reviewCount = Number(product.reviewCount || 0)

  async function quickAdd(e) {
    e.preventDefault()
    e.stopPropagation()
    if (!inStock) return
    if (!variant) {
      showToast('Select a pack on the product page')
      return
    }
    try {
      setAdding(true)
      await addItem(variant, product, variant.minOrderQty || 1)
      setJustAdded(true)
      showToast(`Added ${product.name} (${variant.packLabel})`)
      openCartDrawer()
      window.setTimeout(() => setJustAdded(false), 1400)
    } catch (err) {
      showToast(err.response?.data?.error?.message || 'Could not add to cart')
    } finally {
      setAdding(false)
    }
  }

  return (
    <div
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-leaf/40 hover:shadow-md',
        className,
      )}
    >
      <Link
        to={`/product/${product.slug}`}
        className="relative aspect-square overflow-hidden bg-canvas"
      >
        <img
          src={image?.url || PLACEHOLDER_IMAGE}
          alt={image?.alt || product.name}
          className={cn(
            'h-full w-full object-cover transition duration-500 group-hover:scale-105',
            !inStock && 'opacity-65 grayscale-[25%]',
          )}
          loading="lazy"
          width="400"
          height="400"
          onError={(e) => {
            if (e.currentTarget.dataset.fallback) return
            e.currentTarget.dataset.fallback = '1'
            e.currentTarget.src = PLACEHOLDER_IMAGE
          }}
        />
        <div className="absolute left-2 top-2 flex flex-wrap gap-1.5 sm:left-3 sm:top-3">
          {badge ? <Badge tone={badge}>{badge}</Badge> : null}
          {discountPct > 0 ? (
            <span className="inline-flex items-center rounded bg-forest/90 px-2 py-0.5 text-[11px] font-bold tracking-wide text-gold">
              {discountPct}% OFF
            </span>
          ) : null}
        </div>
        {!inStock ? (
          <span className="absolute bottom-2 left-2 rounded-md bg-ink/80 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white sm:bottom-3 sm:left-3">
            Out of stock
          </span>
        ) : null}
        <button
          type="button"
          className="absolute right-2 top-2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-forest shadow-sm transition hover:scale-105 sm:right-3 sm:top-3"
          aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            toggleWish(product.id)
            showToast(wished ? 'Removed from wishlist' : 'Saved to wishlist')
          }}
        >
          <Heart className={cn('h-4 w-4 transition', wished && 'fill-danger text-danger')} />
        </button>
      </Link>

      <div className="flex flex-1 flex-col gap-1.5 p-3 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[11px] font-bold uppercase tracking-[0.12em] text-leaf">
            {product.cropType}
          </span>
          {rating > 0 ? (
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-ink">
              <Star className="h-3.5 w-3.5 fill-gold text-gold" />
              {rating.toFixed(1)}
              {reviewCount > 0 ? <span className="text-ink-muted">({reviewCount})</span> : null}
            </span>
          ) : null}
        </div>

        <Link to={`/product/${product.slug}`}>
          <h3 className="line-clamp-2 text-sm font-bold leading-snug text-ink transition group-hover:text-leaf sm:text-base">
            {product.name}
          </h3>
        </Link>

        <p className="line-clamp-1 text-xs text-ink-muted sm:text-sm">
          {product.attributeLine || product.shortDescription}
        </p>

        {variants.length > 0 ? (
          <div className="mt-1 flex flex-wrap gap-1">
            {variants.slice(0, 3).map((v) => {
              const active = variant?.id === v.id
              const vOut = (v.availableQty ?? 1) <= 0
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    setSelectedVariantId(v.id)
                  }}
                  className={cn(
                    'rounded-md border px-2 py-0.5 text-[11px] font-bold transition',
                    active
                      ? 'border-forest bg-forest text-white'
                      : 'border-line bg-canvas text-ink hover:border-leaf/50',
                    vOut && !active && 'opacity-50 line-through',
                  )}
                >
                  {v.packLabel}
                </button>
              )
            })}
          </div>
        ) : null}

        <div className="mt-auto flex items-center justify-between gap-2 pt-2 sm:pt-3">
          <Price paise={activePrice} compareAtPaise={activeCompare} size="sm" />
          <button
            type="button"
            disabled={!inStock || adding}
            onClick={quickAdd}
            className={cn(
              'inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition sm:min-h-10 sm:px-3',
              !inStock
                ? 'cursor-not-allowed bg-line text-ink-muted'
                : justAdded
                  ? 'bg-forest text-gold'
                  : 'bg-leaf text-white hover:bg-forest',
            )}
            aria-label={inStock ? 'Add to cart' : 'Out of stock'}
          >
            {justAdded ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Added</span>
              </>
            ) : !inStock ? (
              <span>Sold out</span>
            ) : (
              <>
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>Add</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
