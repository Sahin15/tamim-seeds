import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import {
  BookOpen,
  ChevronDown,
  FlaskConical,
  Heart,
  Mail,
  MessageCircle,
  MessageSquare,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Sprout,
  Truck,
} from 'lucide-react'
import api from '@/lib/api'
import { Seo } from '@/components/Seo'
import { Button } from '@/components/ui/Button'
import { ProductCard } from '@/components/ProductCard'
import { ProductGridSkeleton } from '@/components/ui/Skeleton'
import {
  buildWhatsAppUrl,
  WHATSAPP_DISPLAY_NUMBER,
  WHATSAPP_E164,
} from '@/components/WhatsAppEnquiry'
import {
  fetchBlog,
  fetchBlogPost,
  fetchConfig,
  fetchCropGuide,
  fetchCropGuides,
  fetchProducts,
} from '@/lib/catalogApi'
import { useAuthStore } from '@/stores/auth'
import { useCartStore, useUiStore, useWishlistStore } from '@/stores/cart'
import { cn, formatInr, formatInrExact } from '@/lib/utils'
import { OrderTimeline, StatusPill } from '@/pages/AccountPages'

const PLACEHOLDER_IMAGE = '/placeholder-seed.svg'

export function TrackOrderPage() {
  const [params] = useSearchParams()
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const form = useForm({
    defaultValues: {
      orderNumber: params.get('orderNumber') || '',
      phone: '',
      email: '',
    },
  })

  useEffect(() => {
    const pre = params.get('orderNumber')
    if (pre) form.setValue('orderNumber', pre)
  }, [params])

  async function onSubmit(values) {
    try {
      setBusy(true)
      setError('')
      const { data } = await api.post('/track-order', {
        orderNumber: values.orderNumber.trim(),
        phone: values.phone.trim() || undefined,
        email: values.email.trim() || undefined,
      })
      setResult(data.data)
    } catch (err) {
      setResult(null)
      setError(err.response?.data?.error?.message || 'Order not found. Check your order number and phone or email.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Seo title="Track Order" />
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mx-auto max-w-lg rounded-2xl border border-line bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-2 text-leaf">
            <Truck className="h-5 w-5" />
            <span className="text-xs font-bold uppercase tracking-[0.16em]">Live Parcel Status</span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold text-forest sm:text-3xl">Track Your Order</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Enter your order number along with the phone number or email used at checkout.
          </p>

          <form onSubmit={form.handleSubmit(onSubmit)} className="mt-6 space-y-3.5">
            <label className="block text-sm">
              <span className="font-semibold text-forest">Order Number</span>
              <input
                className="mt-1 min-h-11 w-full rounded-lg border border-line px-3 text-sm uppercase"
                placeholder="e.g. TS-2026-0001"
                {...form.register('orderNumber', { required: true })}
              />
            </label>
            <label className="block text-sm">
              <span className="font-semibold text-forest">Phone Number</span>
              <input
                inputMode="tel"
                className="mt-1 min-h-11 w-full rounded-lg border border-line px-3 text-sm"
                placeholder="10-digit mobile number"
                {...form.register('phone')}
              />
            </label>
            <label className="block text-sm">
              <span className="font-semibold text-forest">Or Email Address</span>
              <input
                type="email"
                className="mt-1 min-h-11 w-full rounded-lg border border-line px-3 text-sm"
                placeholder="you@example.com"
                {...form.register('email')}
              />
            </label>
            {error ? (
              <p className="rounded-lg bg-danger/10 px-3 py-2 text-xs font-semibold text-danger">{error}</p>
            ) : null}
            <Button type="submit" variant="forest" className="w-full" disabled={busy}>
              {busy ? 'Checking…' : 'Track Order'}
            </Button>
          </form>
        </div>

        {result ? (
          <div className="mt-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-5">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-xl font-extrabold text-forest">{result.orderNumber}</h2>
                  <StatusPill status={result.status} />
                </div>
                <p className="mt-1 text-xs text-ink-muted">
                  Placed {new Date(result.createdAt).toLocaleDateString('en-IN')} ·{' '}
                  <span className="uppercase">{result.paymentMethod || 'prepaid'}</span>
                </p>
              </div>
              <p className="text-lg font-extrabold text-forest tabular">
                {formatInrExact(result.pricing?.totalPaise)}
              </p>
            </div>

            <OrderTimeline order={result} />

            {result.tracking?.awb ? (
              <div className="rounded-2xl border border-leaf/30 bg-leaf/5 p-4 text-sm">
                <p className="font-bold text-forest">
                  Courier: {result.tracking.carrier || 'Standard Courier'} · AWB: {result.tracking.awb}
                </p>
                {result.tracking.url ? (
                  <a
                    href={result.tracking.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block text-xs font-bold text-leaf underline"
                  >
                    Open courier tracking →
                  </a>
                ) : null}
              </div>
            ) : null}

            {(result.items || []).length > 0 ? (
              <div className="rounded-2xl border border-line bg-white p-5">
                <h3 className="font-extrabold text-forest">Items in Parcel</h3>
                <ul className="mt-3 divide-y divide-line text-sm">
                  {result.items.map((item, i) => (
                    <li key={i} className="flex justify-between gap-3 py-2.5">
                      <span>
                        {item.name} ({item.packLabel}) × {item.quantity}
                      </span>
                      <span className="font-bold tabular">{formatInrExact(item.lineTotalPaise)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </>
  )
}

export function WishlistPage() {
  const user = useAuthStore((s) => s.user)
  const ids = useWishlistStore((s) => s.ids)
  const addItem = useCartStore((s) => s.addItem)
  const showToast = useUiStore((s) => s.showToast)
  const openCartDrawer = useUiStore((s) => s.openCartDrawer)
  const [addingAll, setAddingAll] = useState(false)

  const { data: serverList, isLoading: serverLoading } = useQuery({
    queryKey: ['wishlist-server', user?.id, ids.length],
    queryFn: async () => (await api.get('/wishlist')).data.data,
    enabled: Boolean(user),
  })

  const { data: guestCatalog, isLoading: guestLoading } = useQuery({
    queryKey: ['all-for-wishlist'],
    queryFn: () => fetchProducts({ limit: 50 }),
    enabled: !user,
  })

  const isLoading = user ? serverLoading : guestLoading
  const products = user
    ? serverList || []
    : (guestCatalog?.data || []).filter((p) => ids.includes(p.id))

  async function addAllToCart() {
    const available = products.filter(
      (p) => (p.variants?.find((v) => v.availableQty > 0) || p.defaultVariant)?.availableQty > 0,
    )
    if (!available.length) {
      showToast('No in-stock varieties to add')
      return
    }
    try {
      setAddingAll(true)
      for (const p of available) {
        const v = p.variants?.find((x) => x.availableQty > 0) || p.defaultVariant
        if (v) await addItem(v, p, v.minOrderQty || 1)
      }
      showToast(`Added ${available.length} variety pack(s) to cart`)
      openCartDrawer()
    } catch (err) {
      showToast(err.response?.data?.error?.message || 'Could not add all items')
    } finally {
      setAddingAll(false)
    }
  }

  return (
    <>
      <Seo title="Wishlist" />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-forest sm:text-3xl">Saved Seed Wishlist</h1>
            <p className="mt-1 text-sm text-ink-muted">
              Keep track of hybrids and packs for your upcoming sowing window
            </p>
          </div>
          {products.length > 0 ? (
            <Button variant="forest" size="sm" disabled={addingAll} onClick={addAllToCart}>
              <ShoppingBag className="h-4 w-4" />
              {addingAll ? 'Adding…' : 'Add All Available to Cart'}
            </Button>
          ) : null}
        </div>

        <div className="mt-6 sm:mt-8">
          {isLoading ? (
            <ProductGridSkeleton count={4} />
          ) : products.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-line bg-white p-12 text-center">
              <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-canvas text-leaf">
                <Heart className="h-7 w-7" />
              </span>
              <h2 className="mt-4 text-xl font-extrabold text-forest">No saved varieties yet</h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">
                Tap the heart icon on any seed pack to compare varieties and save them for the season.
              </p>
              <Button as={Link} to="/shop" variant="forest" className="mt-6">
                Explore Seed Catalog
              </Button>
            </div>
          )}
        </div>
      </div>
    </>
  )
}

export function AboutPage() {
  const { data: config } = useQuery({ queryKey: ['config'], queryFn: fetchConfig })
  return (
    <>
      <Seo title="About Us" />
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="grid items-center gap-8 rounded-3xl bg-forest p-7 text-white sm:p-10 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold">
              A {config?.legalName || 'Nur International'} Brand
            </p>
            <h1 className="mt-3 text-3xl font-extrabold sm:text-5xl">About Tamim Seeds</h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/85 sm:text-lg">
              {config?.aboutHtml ||
                'Tamim Seeds is a Nur International brand delivering lab-tested agricultural seeds and farmer-first agronomy across India.'}
            </p>
          </div>
          <div className="mx-auto w-full max-w-xs overflow-hidden rounded-2xl border-2 border-gold/40 bg-forest-dark shadow-xl">
            <img
              src="/owner-tamim.jpg"
              alt="Nur Hasan Mondal — Founder & Owner of Tamim Seeds"
              className="aspect-square w-full object-cover object-center"
            />
            <div className="bg-forest-dark/90 px-4 py-3 text-center">
              <p className="text-base font-extrabold text-white">Nur Hasan Mondal</p>
              <p className="text-xs font-semibold text-gold">Founder & Owner · Tamim Seeds</p>
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-3">
          {[
            {
              icon: FlaskConical,
              title: 'Batch Quality Control',
              body: 'Every seed lot undergoes germination, physical purity, and moisture verification before sealed retail packing.',
            },
            {
              icon: Sprout,
              title: 'Regional Adaptation',
              body: 'Selected vegetable, fruit, flower, and herb genetics evaluated across Indian Kharif, Rabi, and Summer belts.',
            },
            {
              icon: ShieldCheck,
              title: 'Transparent Packs',
              body: 'Honest net weights, clear sowing windows, GST invoicing, and dedicated post-purchase grower support.',
            },
          ].map((c) => (
            <div key={c.title} className="rounded-2xl border border-line bg-white p-6">
              <c.icon className="h-7 w-7 text-leaf" />
              <h2 className="mt-3 text-lg font-extrabold text-forest">{c.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{c.body}</p>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

const FAQS = [
  {
    q: 'How are seed germination and lot quality verified?',
    a: 'Every Tamim Seeds pack carries batch-tested seed processed and sealed after germination and purity checks under Nur International standards.',
  },
  {
    q: 'How long does parcel delivery take across India?',
    a: 'Metro and major agricultural hub PIN codes deliver in 2–4 working days, and other serviceable PIN codes in 4–7 working days. Check exact EDD on any product page.',
  },
  {
    q: 'Do you support Cash on Delivery (COD)?',
    a: 'Yes, COD is available on serviceable PIN codes up to the eligible order cap. Prepaid orders (UPI, Cards, NetBanking) carry zero COD handling fee.',
  },
  {
    q: 'What pack sizes are available for kitchen gardens vs commercial growers?',
    a: 'We pack varieties in convenient 10 g / 20 g / 50 g / 250 g pouches so both home growers and commercial farmers can order exact quantities.',
  },
]

export function FarmerSupportPage() {
  const { data: config } = useQuery({ queryKey: ['config'], queryFn: fetchConfig })
  const [openFaq, setOpenFaq] = useState(0)

  return (
    <>
      <Seo title="Farmer Support" />
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <span className="text-xs font-bold uppercase tracking-[0.16em] text-leaf">Grower Care</span>
        <h1 className="mt-2 text-3xl font-extrabold text-forest sm:text-4xl">Farmer Support Desk</h1>
        <p className="mt-3 max-w-2xl leading-relaxed text-ink-muted">
          {config?.farmerSupportHtml ||
            'Reach our agronomy desk for sowing guidance, pro-tray nursery tips, pack authenticity verification, and bulk order assistance.'}
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-line bg-white p-5">
            <Phone className="h-6 w-6 text-leaf" />
            <h2 className="mt-3 font-bold text-forest">Helpline Phone</h2>
            <p className="mt-1 text-sm font-semibold text-ink">{config?.supportPhone}</p>
            <p className="mt-1 text-xs text-ink-muted">Mon–Sat · 9:00 AM – 6:30 PM IST</p>
          </div>
          <div className="rounded-2xl border border-line bg-white p-5">
            <Mail className="h-6 w-6 text-leaf" />
            <h2 className="mt-3 font-bold text-forest">Email Support</h2>
            <p className="mt-1 text-sm font-semibold text-ink">{config?.supportEmail}</p>
            <p className="mt-1 text-xs text-ink-muted">Replies within 1 business day</p>
          </div>
          <div className="rounded-2xl border border-line bg-white p-5">
            <BookOpen className="h-6 w-6 text-leaf" />
            <h2 className="mt-3 font-bold text-forest">Crop Guides</h2>
            <p className="mt-1 text-xs text-ink-muted">Step-by-step sowing & nutrition sheets</p>
            <Link to="/crop-guide" className="mt-2 inline-block text-xs font-bold text-leaf underline">
              Explore Crop Guides →
            </Link>
          </div>
        </div>

        <div className="mt-10">
          <h2 className="text-2xl font-extrabold text-forest">Frequently Asked Questions</h2>
          <div className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
            {FAQS.map((item, idx) => {
              const open = openFaq === idx
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? -1 : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-bold text-forest hover:bg-canvas"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={cn('h-4 w-4 shrink-0 transition', open && 'rotate-180')}
                    />
                  </button>
                  {open ? (
                    <p className="border-t border-line bg-canvas/50 px-5 py-4 text-sm leading-relaxed text-ink-muted">
                      {item.a}
                    </p>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </>
  )
}

export function ContactPage() {
  const showToast = useUiStore((s) => s.showToast)
  const { data: config } = useQuery({ queryKey: ['config'], queryFn: fetchConfig })
  const form = useForm({ defaultValues: { name: '', email: '', phone: '', subject: '', message: '' } })

  return (
    <>
      <Seo title="Contact" />
      <div className="mx-auto grid max-w-5xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_1.3fr]">
        <div>
          <span className="text-xs font-bold uppercase tracking-[0.16em] text-leaf">Get in touch</span>
          <h1 className="mt-2 text-3xl font-extrabold text-forest">Contact Us</h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">
            Questions about seed selection, regional suitability, wholesale enquiries, or an active
            order? Send our team a message.
          </p>
          <div className="mt-6 space-y-3 rounded-2xl border border-line bg-white p-5 text-sm">
            <p className="flex items-center gap-2 font-semibold text-forest">
              <Phone className="h-4 w-4 text-leaf" /> {config?.supportPhone}
            </p>
            <p className="flex items-center gap-2 font-semibold text-forest">
              <Mail className="h-4 w-4 text-leaf" /> {config?.supportEmail}
            </p>
            <a
              href={`https://wa.me/${WHATSAPP_E164}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 font-bold text-[#188647] hover:underline"
            >
              <MessageCircle className="h-4 w-4" /> WhatsApp Desk: {WHATSAPP_DISPLAY_NUMBER}
            </a>
            <p className="flex items-center gap-2 text-ink-muted">
              <MessageSquare className="h-4 w-4 text-leaf" /> Operated by {config?.legalName || 'Nur International'}
            </p>
          </div>
        </div>

        <form
          className="space-y-3.5 rounded-2xl border border-line bg-white p-6 shadow-sm"
          onSubmit={form.handleSubmit(async (values) => {
            try {
              await api.post('/contact', values)
              showToast('Message sent — we will get back to you shortly')
              form.reset()
            } catch (err) {
              showToast(err.response?.data?.error?.message || 'Could not send message')
            }
          })}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-semibold text-forest">Your Name</span>
              <input
                required
                className="mt-1 min-h-11 w-full rounded-lg border border-line px-3 text-sm"
                placeholder="Full name"
                {...form.register('name', { required: true })}
              />
            </label>
            <label className="block text-sm">
              <span className="font-semibold text-forest">Email Address</span>
              <input
                type="email"
                required
                className="mt-1 min-h-11 w-full rounded-lg border border-line px-3 text-sm"
                placeholder="you@example.com"
                {...form.register('email', { required: true })}
              />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-semibold text-forest">Phone (optional)</span>
              <input
                inputMode="tel"
                className="mt-1 min-h-11 w-full rounded-lg border border-line px-3 text-sm"
                placeholder="10-digit mobile"
                {...form.register('phone')}
              />
            </label>
            <label className="block text-sm">
              <span className="font-semibold text-forest">Subject (optional)</span>
              <input
                className="mt-1 min-h-11 w-full rounded-lg border border-line px-3 text-sm"
                placeholder="Seed advice / Bulk order"
                {...form.register('subject')}
              />
            </label>
          </div>
          <label className="block text-sm">
            <span className="font-semibold text-forest">Message</span>
            <textarea
              required
              minLength={5}
              className="mt-1 min-h-32 w-full rounded-lg border border-line px-3 py-2 text-sm"
              placeholder="How can we help your farm or garden?"
              {...form.register('message', { required: true })}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <Button type="submit" variant="forest" className="w-full" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? 'Sending…' : 'Send Email Message'}
            </Button>
            <button
              type="button"
              onClick={() => {
                const v = form.getValues()
                if (!v.name?.trim() || !v.message?.trim()) {
                  showToast('Enter your name and message to send on WhatsApp')
                  return
                }
                const url = buildWhatsAppUrl({
                  name: v.name,
                  phone: v.phone,
                  topic: v.subject || 'Website Enquiry',
                  message: v.message,
                })
                window.open(url, '_blank', 'noopener,noreferrer')
                showToast('Opening WhatsApp chat with Tamim Seeds')
              }}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1F9D55] px-4 text-sm font-bold text-white transition hover:bg-[#188647]"
            >
              <MessageCircle className="h-4 w-4" />
              Send on WhatsApp
            </button>
          </div>
        </form>
      </div>
    </>
  )
}

export function BlogListPage() {
  const { data: posts = [], isLoading } = useQuery({ queryKey: ['blog'], queryFn: fetchBlog })
  return (
    <>
      <Seo title="Farming Blog" />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <span className="text-xs font-bold uppercase tracking-[0.16em] text-leaf">Grower Journal</span>
        <h1 className="mt-1 text-3xl font-extrabold text-forest sm:text-4xl">Farming & Sowing Blog</h1>
        <p className="mt-2 text-ink-muted">Seasonal guidance, nursery best practices, and field updates.</p>

        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {isLoading
            ? [1, 2, 3].map((i) => <div key={i} className="h-72 animate-pulse rounded-2xl bg-line/60" />)
            : posts.map((p) => (
                <Link
                  key={p.id}
                  to={`/blog/${p.slug}`}
                  className="group overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="aspect-[16/10] overflow-hidden bg-canvas">
                    <img
                      src={p.coverUrl || PLACEHOLDER_IMAGE}
                      alt={p.title}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-5">
                    {p.publishedAt ? (
                      <p className="text-xs font-semibold text-leaf">
                        {new Date(p.publishedAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                    ) : null}
                    <h2 className="mt-1 text-xl font-bold text-forest group-hover:text-leaf">
                      {p.title}
                    </h2>
                    <p className="mt-2 text-sm text-ink-muted">{p.excerpt}</p>
                  </div>
                </Link>
              ))}
        </div>
      </div>
    </>
  )
}

export function BlogPostPage() {
  const { slug } = useParams()
  const { data: post, isError } = useQuery({ queryKey: ['blog', slug], queryFn: () => fetchBlogPost(slug) })
  if (isError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-extrabold text-forest">Article not found</h1>
        <Button as={Link} to="/blog" variant="forest" className="mt-4">
          Back to Blog
        </Button>
      </div>
    )
  }
  if (!post) return <div className="p-10 text-center text-ink-muted">Loading article…</div>
  return (
    <>
      <Seo title={post.title} />
      <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <nav className="mb-4 text-xs text-ink-muted sm:text-sm">
          <Link to="/" className="hover:text-forest">Home</Link> /{' '}
          <Link to="/blog" className="hover:text-forest">Blog</Link> /{' '}
          <span className="font-semibold text-forest">{post.title}</span>
        </nav>
        <h1 className="text-3xl font-extrabold text-forest sm:text-4xl">{post.title}</h1>
        {post.publishedAt ? (
          <p className="mt-2 text-xs font-semibold text-leaf">
            Published {new Date(post.publishedAt).toLocaleDateString('en-IN')}
          </p>
        ) : null}
        {post.coverUrl ? (
          <img
            src={post.coverUrl}
            alt={post.title}
            className="mt-6 aspect-[16/9] w-full rounded-2xl object-cover"
          />
        ) : null}
        <p className="mt-6 whitespace-pre-wrap text-base leading-relaxed text-ink-muted">{post.body}</p>
        <div className="mt-10 rounded-2xl bg-forest p-6 text-white">
          <h2 className="text-xl font-extrabold">Ready for sowing?</h2>
          <p className="mt-1 text-sm text-white/80">Explore certified Tamim seed packs for your field.</p>
          <Button as={Link} to="/shop" className="mt-4">
            Shop Seeds →
          </Button>
        </div>
      </article>
    </>
  )
}

export function CropGuideListPage() {
  const { data: guides = [], isLoading } = useQuery({
    queryKey: ['crop-guides'],
    queryFn: fetchCropGuides,
  })
  const [selectedCrop, setSelectedCrop] = useState('')
  const crops = [...new Set(guides.map((g) => g.cropType).filter(Boolean))]
  const visible = selectedCrop ? guides.filter((g) => g.cropType === selectedCrop) : guides

  return (
    <>
      <Seo title="Crop Guides" />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <span className="text-xs font-bold uppercase tracking-[0.16em] text-leaf">Agronomy Library</span>
        <h1 className="mt-1 text-3xl font-extrabold text-forest sm:text-4xl">Crop Cultivation Guides</h1>
        <p className="mt-2 text-ink-muted">
          Nursery preparation, spacing, irrigation, and harvest advice for Tamim Seeds varieties.
        </p>

        {crops.length > 1 ? (
          <div className="mt-6 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCrop('')}
              className={cn(
                'rounded-full px-4 py-1.5 text-xs font-bold transition',
                !selectedCrop ? 'bg-forest text-white' : 'border border-line bg-white text-ink-muted',
              )}
            >
              All Crops
            </button>
            {crops.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setSelectedCrop(c)}
                className={cn(
                  'rounded-full px-4 py-1.5 text-xs font-bold transition',
                  selectedCrop === c
                    ? 'bg-forest text-white'
                    : 'border border-line bg-white text-ink-muted',
                )}
              >
                {c}
              </button>
            ))}
          </div>
        ) : null}

        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {isLoading
            ? [1, 2].map((i) => <div key={i} className="h-64 animate-pulse rounded-2xl bg-line/60" />)
            : visible.map((g) => (
                <Link
                  key={g.id}
                  to={`/crop-guide/${g.slug}`}
                  className="group overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="aspect-[16/10] overflow-hidden bg-canvas">
                    <img
                      src={g.coverUrl || PLACEHOLDER_IMAGE}
                      alt={g.title}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-5">
                    <p className="text-xs font-bold uppercase tracking-wider text-leaf">{g.cropType}</p>
                    <h2 className="mt-1 text-xl font-bold text-forest group-hover:text-leaf">
                      {g.title}
                    </h2>
                    <p className="mt-2 text-sm text-ink-muted">{g.excerpt}</p>
                  </div>
                </Link>
              ))}
        </div>
      </div>
    </>
  )
}

export function CropGuidePage() {
  const { slug } = useParams()
  const { data: guide, isError } = useQuery({
    queryKey: ['crop-guide', slug],
    queryFn: () => fetchCropGuide(slug),
  })
  const { data: recRes } = useQuery({
    queryKey: ['guide-seeds', guide?.cropType],
    queryFn: () => fetchProducts({ cropType: guide.cropType, limit: 4 }),
    enabled: Boolean(guide?.cropType),
  })
  const recommended = recRes?.data || []

  if (isError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-extrabold text-forest">Crop guide not found</h1>
        <Button as={Link} to="/crop-guide" variant="forest" className="mt-4">
          All Crop Guides
        </Button>
      </div>
    )
  }
  if (!guide) return <div className="p-10 text-center text-ink-muted">Loading guide…</div>

  return (
    <>
      <Seo title={guide.title} />
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        <article className="mx-auto max-w-3xl">
          <nav className="mb-4 text-xs text-ink-muted sm:text-sm">
            <Link to="/" className="hover:text-forest">Home</Link> /{' '}
            <Link to="/crop-guide" className="hover:text-forest">Crop Guide</Link> /{' '}
            <span className="font-semibold text-forest">{guide.title}</span>
          </nav>
          <p className="text-xs font-bold uppercase tracking-wider text-leaf">{guide.cropType}</p>
          <h1 className="mt-2 text-3xl font-extrabold text-forest sm:text-4xl">{guide.title}</h1>
          {guide.coverUrl ? (
            <img
              src={guide.coverUrl}
              alt={guide.title}
              className="mt-6 aspect-[16/9] w-full rounded-2xl object-cover"
            />
          ) : null}
          <p className="mt-6 whitespace-pre-wrap text-base leading-relaxed text-ink-muted">
            {guide.body}
          </p>
        </article>

        {recommended.length > 0 ? (
          <section className="mt-14 border-t border-line pt-10">
            <div className="flex items-end justify-between gap-3">
              <h2 className="text-2xl font-extrabold text-forest">
                Recommended {guide.cropType} Seeds
              </h2>
              <Link
                to={`/shop?crop=${encodeURIComponent(guide.cropType)}`}
                className="text-sm font-bold text-leaf hover:text-forest"
              >
                View all →
              </Link>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {recommended.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </>
  )
}

function PolicyShell({ title, updated = '2026', children }) {
  return (
    <>
      <Seo title={title} />
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-leaf">
          Tamim Seeds · Nur International
        </p>
        <h1 className="mt-2 text-3xl font-extrabold text-forest">{title}</h1>
        <p className="mt-1 text-xs text-ink-muted">Effective {updated}</p>
        <div className="mt-6 space-y-5 rounded-2xl border border-line bg-white p-6 text-sm leading-relaxed text-ink-muted sm:p-8">
          {children}
        </div>
      </div>
    </>
  )
}

export function PrivacyPage() {
  return (
    <PolicyShell title="Privacy Policy">
      <section>
        <h2 className="text-base font-extrabold text-forest">1. Information We Collect</h2>
        <p className="mt-1">
          Tamim Seeds (a Nur International brand) collects your name, contact phone number, email
          address, delivery PIN code and farm/street address to process, dispatch, and support seed
          orders.
        </p>
      </section>
      <section>
        <h2 className="text-base font-extrabold text-forest">2. Payments & Security</h2>
        <p className="mt-1">
          Online payments are handled over encrypted Razorpay gateways. We never store raw card
          numbers or UPI PINs on our servers.
        </p>
      </section>
      <section>
        <h2 className="text-base font-extrabold text-forest">3. Order Updates & Support</h2>
        <p className="mt-1">
          We use your contact details strictly for order confirmation, AWB shipment tracking, and
          customer care. To request data updates or deletion, reach out via the Contact page.
        </p>
      </section>
    </PolicyShell>
  )
}

export function TermsPage() {
  return (
    <PolicyShell title="Terms of Service">
      <section>
        <h2 className="text-base font-extrabold text-forest">1. Product Usage & Storage</h2>
        <p className="mt-1">
          Agricultural seeds are living inputs sensitive to temperature, moisture, soil preparation,
          and regional sowing windows. Store unopened packs in a cool, dry place prior to sowing.
        </p>
      </section>
      <section>
        <h2 className="text-base font-extrabold text-forest">2. Pricing & Taxes</h2>
        <p className="mt-1">
          All storefront prices are displayed in Indian Rupees (INR). Applicable GST and delivery
          charges are itemized clearly before order confirmation.
        </p>
      </section>
      <section>
        <h2 className="text-base font-extrabold text-forest">3. Cancellation</h2>
        <p className="mt-1">
          Orders may be cancelled prior to packing and dispatch from your Account Order Detail page
          or by contacting Farmer Support.
        </p>
      </section>
    </PolicyShell>
  )
}

export function ShippingPolicyPage() {
  const { data: config } = useQuery({ queryKey: ['config'], queryFn: fetchConfig })
  const freeAbovePaise = config?.shipping?.freeAbovePaise ?? 150000
  return (
    <PolicyShell title="Shipping Policy">
      <section>
        <h2 className="text-base font-extrabold text-forest">Dispatch & Timelines</h2>
        <p className="mt-1">
          Confirmed orders are typically packed within 24 working hours. Delivery takes 2–4 working
          days for metro/agricultural hub PIN codes and 4–7 working days across rest of India.
        </p>
      </section>
      <section>
        <h2 className="text-base font-extrabold text-forest">Free Shipping & COD</h2>
        <p className="mt-1">
          Orders with a taxable subtotal above {formatInr(freeAbovePaise)} qualify for Free Pan-India
          Shipping. Cash on Delivery availability can be verified on every product page by entering
          your 6-digit PIN code.
        </p>
      </section>
    </PolicyShell>
  )
}

export function RefundPolicyPage() {
  return (
    <PolicyShell title="Returns & Refund Policy">
      <section>
        <h2 className="text-base font-extrabold text-forest">Damaged or Incorrect Parcels</h2>
        <p className="mt-1">
          If a parcel arrives tampered, water-damaged, or contains an incorrect seed pack, please
          contact our support team within 48 hours of delivery with your order number and parcel
          photos for a prompt replacement or refund.
        </p>
      </section>
      <section>
        <h2 className="text-base font-extrabold text-forest">Refund Processing</h2>
        <p className="mt-1">
          Approved prepaid refunds are credited back to the original UPI/card/bank source within 5–7
          business days. Opened seed pouches cannot be returned unless a verified lot defect applies.
        </p>
      </section>
    </PolicyShell>
  )
}
