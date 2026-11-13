import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Minus, Plus, ShoppingBag, Sprout, Trash2, Truck, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { fetchConfig } from '@/lib/catalogApi'
import { useCartStore, useUiStore } from '@/stores/cart'
import { formatInr, formatInrExact } from '@/lib/utils'

const PLACEHOLDER_IMAGE = '/placeholder-seed.svg'

export function MiniCartDrawer() {
  const navigate = useNavigate()
  const open = useUiStore((s) => s.cartDrawerOpen)
  const close = useUiStore((s) => s.closeCartDrawer)
  const showToast = useUiStore((s) => s.showToast)
  const items = useCartStore((s) => s.items)
  const setQuantity = useCartStore((s) => s.setQuantity)
  const removeItem = useCartStore((s) => s.removeItem)
  const subtotalPaise = items.reduce((sum, i) => sum + i.pricePaise * i.quantity, 0)
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0)

  const { data: config } = useQuery({ queryKey: ['config'], queryFn: fetchConfig })
  const freeAbovePaise = config?.shipping?.freeAbovePaise ?? 150000
  const remainingPaise = Math.max(0, freeAbovePaise - subtotalPaise)
  const progressPct = Math.min(100, Math.round((subtotalPaise / Math.max(1, freeAbovePaise)) * 100))

  useEffect(() => {
    if (!open) return undefined
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKeyDown(e) {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, close])

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Shopping cart">
          <motion.button
            type="button"
            aria-label="Close cart drawer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
            className="absolute inset-0 bg-forest-dark/50 backdrop-blur-[1px]"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 36 }}
            className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-surface shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-5 w-5 text-forest" />
                <h2 className="text-lg font-extrabold text-forest">
                  Your Cart {itemCount > 0 ? `(${itemCount})` : ''}
                </h2>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="Close cart"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-forest"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {items.length > 0 ? (
              <div className="border-b border-line bg-canvas px-5 py-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-forest">
                  <Truck className="h-4 w-4 shrink-0 text-leaf" />
                  {remainingPaise === 0 ? (
                    <span>You unlocked Free Pan-India Shipping!</span>
                  ) : (
                    <span>
                      Add <span className="font-extrabold">{formatInr(remainingPaise)}</span> more for{' '}
                      <span className="font-extrabold text-leaf">Free Shipping</span>
                    </span>
                  )}
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line">
                  <div
                    className="h-full rounded-full bg-leaf transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            ) : null}

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                  <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-canvas text-leaf">
                    <Sprout className="h-7 w-7" />
                  </span>
                  <p className="mt-4 text-lg font-extrabold text-forest">Your seed basket is empty</p>
                  <p className="mt-1 max-w-xs text-sm text-ink-muted">
                    Explore lab-tested vegetable, flower, fruit, and herb seeds for your next season.
                  </p>
                  <div className="mt-6 flex flex-wrap justify-center gap-2">
                    <Button
                      variant="forest"
                      onClick={() => {
                        close()
                        navigate('/shop')
                      }}
                    >
                      Browse All Seeds
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        close()
                        navigate('/crop-guide')
                      }}
                    >
                      Crop Guides
                    </Button>
                  </div>
                </div>
              ) : (
                <ul className="space-y-3">
                  {items.map((item) => (
                    <li
                      key={item.variantId}
                      className="flex gap-3 rounded-xl border border-line bg-canvas/50 p-3"
                    >
                      <Link
                        to={`/product/${item.slug}`}
                        onClick={close}
                        className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-white"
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
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <Link
                              to={`/product/${item.slug}`}
                              onClick={close}
                              className="line-clamp-1 text-sm font-bold text-forest hover:text-leaf"
                            >
                              {item.name}
                            </Link>
                            <span className="mt-0.5 inline-block rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-ink-muted border border-line">
                              {item.packLabel}
                            </span>
                          </div>
                          <button
                            type="button"
                            aria-label={`Remove ${item.name}`}
                            className="p-1 text-ink-muted hover:text-danger"
                            onClick={async () => {
                              try {
                                await removeItem(item.variantId)
                              } catch (err) {
                                showToast(err.response?.data?.error?.message || 'Could not remove item')
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="mt-auto flex items-center justify-between pt-2">
                          <div className="inline-flex items-center rounded-md border border-line bg-white">
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              className="inline-flex h-8 w-8 items-center justify-center text-forest hover:bg-canvas"
                              onClick={async () => {
                                try {
                                  await setQuantity(item.variantId, item.quantity - 1)
                                } catch (err) {
                                  showToast(err.response?.data?.error?.message || 'Could not update quantity')
                                }
                              }}
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-7 text-center text-xs font-bold tabular">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              className="inline-flex h-8 w-8 items-center justify-center text-forest hover:bg-canvas"
                              onClick={async () => {
                                try {
                                  await setQuantity(item.variantId, item.quantity + 1)
                                } catch (err) {
                                  showToast(err.response?.data?.error?.message || 'Could not update quantity')
                                }
                              }}
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <span className="text-sm font-extrabold text-forest tabular">
                            {formatInrExact(item.pricePaise * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {items.length > 0 ? (
              <div className="border-t border-line bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-ink-muted">Estimated subtotal</span>
                  <span className="text-lg font-extrabold text-forest tabular">
                    {formatInrExact(subtotalPaise)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink-muted">
                  Coupons, GST & PIN-code delivery calculated in Cart & Checkout.
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <Button
                    variant="outline"
                    onClick={() => {
                      close()
                      navigate('/cart')
                    }}
                  >
                    View Cart
                  </Button>
                  <Button
                    variant="forest"
                    onClick={() => {
                      close()
                      navigate('/checkout')
                    }}
                  >
                    Checkout <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ) : null}
          </motion.aside>
        </div>
      ) : null}
    </AnimatePresence>
  )
}

