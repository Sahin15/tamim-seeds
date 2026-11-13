import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FlaskConical,
  Leaf,
  Quote,
  ShieldCheck,
  Sprout,
  Tag,
  Users,
} from 'lucide-react'
import { Seo } from '@/components/Seo'
import { Button } from '@/components/ui/Button'
import { ProductCard } from '@/components/ProductCard'
import { ProductGridSkeleton, Skeleton } from '@/components/ui/Skeleton'
import { WhatsAppEnquirySection } from '@/components/WhatsAppEnquiry'
import {
  fetchActiveOffers,
  fetchBanners,
  fetchBlog,
  fetchCategories,
  fetchConfig,
  fetchCropGuides,
  fetchProducts,
  fetchTestimonials,
} from '@/lib/catalogApi'
import { useCartStore, useUiStore } from '@/stores/cart'
import { cn, formatInr } from '@/lib/utils'

const FALLBACK_HERO = '/demo/hero.jpg'
const FALLBACK_MID = '/demo/mid-banner.jpg'
const PLACEHOLDER_IMAGE = '/placeholder-seed.svg'

const COLLECTION_TABS = [
  { id: 'featured', label: 'Featured', params: { featured: '1', sort: 'featured' } },
  { id: 'bestseller', label: 'Best Sellers', params: { badge: 'bestseller', sort: 'featured' } },
  { id: 'new', label: 'New Arrivals', params: { badge: 'new', sort: 'newest' } },
  { id: 'rating', label: 'Top Rated', params: { sort: 'rating' } },
]

const QUICK_CROPS = ['Tomato', 'Chilli', 'Okra', 'Cucumber', 'Brinjal', 'Watermelon']

export function HomePage() {
  const showToast = useUiStore((s) => s.showToast)
  const setCouponCode = useCartStore((s) => s.setCouponCode)
  const [copiedCode, setCopiedCode] = useState('')
  const [activeTab, setActiveTab] = useState('featured')
  const [tIndex, setTIndex] = useState(0)
  const [heroIndex, setHeroIndex] = useState(0)

  const { data: config } = useQuery({ queryKey: ['config'], queryFn: fetchConfig })
  const { data: categories = [], isLoading: catsLoading } = useQuery({
    queryKey: ['categories-home'],
    queryFn: () => fetchCategories(true),
  })
  const tabConfig = COLLECTION_TABS.find((t) => t.id === activeTab) || COLLECTION_TABS[0]
  const { data: showcaseRes, isLoading: productsLoading } = useQuery({
    queryKey: ['home-showcase', activeTab],
    queryFn: () => fetchProducts({ ...tabConfig.params, limit: 8 }),
  })
  const { data: testimonials = [] } = useQuery({
    queryKey: ['testimonials'],
    queryFn: fetchTestimonials,
  })
  const { data: heroBanners = [] } = useQuery({
    queryKey: ['banners', 'home_hero'],
    queryFn: () => fetchBanners('home_hero'),
  })
  const { data: midBanners = [] } = useQuery({
    queryKey: ['banners', 'home_mid'],
    queryFn: () => fetchBanners('home_mid'),
  })
  const { data: offers = [] } = useQuery({
    queryKey: ['active-offers'],
    queryFn: fetchActiveOffers,
  })
  const { data: cropGuides = [] } = useQuery({
    queryKey: ['crop-guides'],
    queryFn: fetchCropGuides,
  })
  const { data: blogPosts = [] } = useQuery({
    queryKey: ['blog'],
    queryFn: fetchBlog,
  })

  const rawShowcase = showcaseRes?.data || []
  const showcaseProducts =
    rawShowcase.length >= 8
      ? rawShowcase.slice(0, 8)
      : rawShowcase.length >= 4
        ? rawShowcase.slice(0, 4)
        : rawShowcase
  const activeTestimonial = testimonials[tIndex] || testimonials[0]

  const heroes =
    heroBanners.length > 0
      ? heroBanners
      : [
          {
            title: config?.hero?.title || 'Good Seeds for a Good Harvest',
            subtitle: config?.hero?.subtitle,
            image: { url: config?.hero?.imageUrl || FALLBACK_HERO, alt: 'Healthy green crop fields at sunrise' },
            href: '/shop',
            cta: 'Shop Seeds',
          },
        ]
  const activeHero = heroes[heroIndex % heroes.length]
  const midBanner = midBanners[0]

  useEffect(() => {
    if (heroes.length < 2) return undefined
    const id = setInterval(() => setHeroIndex((i) => (i + 1) % heroes.length), 6000)
    return () => clearInterval(id)
  }, [heroes.length])

  async function claimCoupon(offer) {
    setCouponCode(offer.code)
    try {
      await navigator.clipboard?.writeText(offer.code)
    } catch {}
    setCopiedCode(offer.code)
    showToast(`Code ${offer.code} copied & saved for checkout`)
    window.setTimeout(() => setCopiedCode(''), 2200)
  }

  const stats = config?.homepageStats || {
    farmers: '10K+',
    products: '500+',
    states: '28+',
    satisfaction: '98%',
  }

  return (
    <>
      <Seo />
      <section className="relative min-h-[70vh] overflow-hidden sm:min-h-[76vh]">
        <AnimatePresence mode="wait">
          <motion.img
            key={activeHero?.image?.url || heroIndex}
            src={activeHero?.image?.url || FALLBACK_HERO}
            alt={activeHero?.image?.alt || activeHero?.title || 'Tamim Seeds agricultural field'}
            initial={{ opacity: 0.4, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6 }}
            className="absolute inset-0 h-full w-full object-cover"
          />
        </AnimatePresence>
        <div className="absolute inset-0 bg-gradient-to-r from-forest/95 via-forest/75 to-forest/30" />
        <div className="relative mx-auto flex min-h-[70vh] max-w-7xl items-end px-4 pb-12 pt-20 sm:min-h-[76vh] sm:items-center sm:px-6 sm:pb-20 sm:pt-20">
          <motion.div
            key={activeHero?.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-2xl text-white"
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-forest-dark/60 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-gold backdrop-blur">
              <Sprout className="h-3.5 w-3.5" />
              Nur International · Lab-Tested Agricultural Seeds
            </span>
            <h1 className="mt-4 text-[clamp(1.9rem,7.5vw,3.75rem)] font-extrabold leading-[1.08]">
              {activeHero?.title || 'Good Seeds for a Good Harvest'}
            </h1>
            <p className="mt-4 max-w-xl text-sm text-white/90 sm:text-lg">{activeHero?.subtitle}</p>
            <div className="mt-6 flex w-full flex-col gap-3 sm:mt-8 sm:w-auto sm:flex-row sm:flex-wrap">
              <Button as={Link} to={activeHero?.href || '/shop'} className="w-full sm:w-auto">
                {activeHero?.cta || 'Shop Seeds'} <ArrowRight className="h-4 w-4" />
              </Button>
              <Button as={Link} to="/crop-guide" variant="secondary" className="w-full sm:w-auto">
                Explore Crop Guides
              </Button>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-white/70">Popular crops:</span>
              {QUICK_CROPS.map((crop) => (
                <Link
                  key={crop}
                  to={`/shop?crop=${encodeURIComponent(crop)}`}
                  className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold text-white backdrop-blur transition hover:border-gold hover:bg-gold hover:text-forest"
                >
                  {crop}
                </Link>
              ))}
            </div>
          </motion.div>
        </div>
        {heroes.length > 1 ? (
          <div className="absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 gap-2">
            {heroes.map((b, i) => (
              <button
                key={b.id || i}
                type="button"
                aria-label={`Show banner ${i + 1}`}
                className={cn(
                  'h-2.5 rounded-full transition-all',
                  i === heroIndex % heroes.length ? 'w-7 bg-gold' : 'w-2.5 bg-white/50',
                )}
                onClick={() => setHeroIndex(i)}
              />
            ))}
          </div>
        ) : null}
      </section>

      <section className="border-b border-line bg-surface">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-2.5 px-3 py-3.5 sm:gap-4 sm:px-6 sm:py-5 lg:grid-cols-4">
          {[
            { icon: ShieldCheck, label: 'Premium Quality', fullLabel: 'Premium Quality Seeds', sub: 'Certified genetic purity' },
            { icon: FlaskConical, label: 'Lab Verified', fullLabel: 'Lab Tested & Verified', sub: 'High germination batches' },
            { icon: Sprout, label: 'For Indian Soil', fullLabel: 'Built for Indian Soil', sub: 'Kharif, Rabi & Summer' },
            { icon: Users, label: 'Farmer Trusted', fullLabel: 'Trusted by Farmers', sub: 'Direct farm-gate dispatch' },
          ].map((item) => (
            <div
              key={item.fullLabel}
              className="flex flex-col items-start gap-2 rounded-xl border border-line/60 bg-canvas p-3 sm:flex-row sm:items-center sm:gap-3 sm:border-0 sm:px-4 sm:py-3"
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-leaf/10 text-leaf sm:h-10 sm:w-10">
                <item.icon className="h-4 w-4 sm:h-5 sm:w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold leading-snug text-forest sm:hidden">{item.label}</p>
                <p className="hidden text-sm font-bold text-forest sm:block">{item.fullLabel}</p>
                <p className="mt-0.5 text-[11px] leading-tight text-ink-muted sm:mt-0 sm:text-xs">{item.sub}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {offers.length ? (
        <section className="border-b border-line bg-gold/15">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2 text-sm font-bold text-forest">
              <Tag className="h-4 w-4 text-leaf" />
              <span>Season Offers · Tap a code to copy & apply at checkout</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {offers.slice(0, 3).map((o) => {
                const isCopied = copiedCode === o.code
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => claimCoupon(o)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-forest px-3.5 py-1.5 text-xs font-bold text-gold shadow-sm transition hover:bg-forest-dark"
                    title={
                      o.minSubtotalPaise
                        ? `Valid on orders above ${formatInr(o.minSubtotalPaise)}`
                        : 'Apply coupon'
                    }
                  >
                    <span>
                      {o.code} · {o.label}
                    </span>
                    {o.minSubtotalPaise ? (
                      <span className="hidden text-white/75 sm:inline">
                        (Min {formatInr(o.minSubtotalPaise)})
                      </span>
                    ) : null}
                    {isCopied ? (
                      <Check className="h-3.5 w-3.5 text-white" />
                    ) : (
                      <Copy className="h-3 w-3 opacity-80" />
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </section>
      ) : null}

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-6 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-forest sm:text-2xl">Shop by Category</h2>
            <p className="mt-0.5 text-sm text-ink-muted">Explore seed varieties tailored for your field</p>
          </div>
          <Link to="/shop" className="text-sm font-bold text-leaf hover:text-forest">
            Full Catalog →
          </Link>
        </div>
        <div className="scrollbar-hide -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-4 sm:justify-items-center sm:gap-6 sm:overflow-visible sm:px-0 md:grid-cols-5 lg:flex lg:items-start lg:justify-between lg:gap-4">
          {catsLoading
            ? Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="flex w-[5.5rem] shrink-0 flex-col items-center sm:w-28">
                  <Skeleton className="h-20 w-20 rounded-full sm:h-24 sm:w-24" />
                  <Skeleton className="mt-3 h-3.5 w-16" />
                </div>
              ))
            : categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/category/${cat.slug}`}
                  className="group flex w-[5.5rem] shrink-0 flex-col items-center text-center sm:w-28"
                >
                  <span className="h-20 w-20 overflow-hidden rounded-full border-4 border-leaf/20 bg-white shadow-sm transition group-hover:scale-105 group-hover:border-gold sm:h-24 sm:w-24">
                    <img
                      src={cat.image?.url || FALLBACK_HERO}
                      alt={cat.name}
                      className="h-full w-full object-cover"
                    />
                  </span>
                  <span className="mt-2 line-clamp-2 text-xs font-bold text-forest sm:mt-3 sm:text-sm">
                    {cat.name}
                  </span>
                  <span className="mt-0.5 hidden text-xs font-semibold text-leaf sm:inline">
                    Shop Now →
                  </span>
                </Link>
              ))}
          <Link
            to="/shop"
            className="group flex w-[5.5rem] shrink-0 flex-col items-center text-center sm:w-28"
          >
            <span className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-dashed border-leaf/30 bg-canvas text-leaf transition group-hover:border-gold sm:h-24 sm:w-24">
              <Leaf className="h-7 w-7 sm:h-8 sm:w-8" />
            </span>
            <span className="mt-2 text-xs font-bold text-forest sm:mt-3 sm:text-sm">View All</span>
          </Link>
        </div>
      </section>

      <section className="bg-surface py-10 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-extrabold text-forest sm:text-3xl">Season Seed Picks</h2>
              <p className="mt-1 text-sm text-ink-muted sm:text-base">
                High-germination packs verified for Indian growing conditions
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {COLLECTION_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'rounded-full px-4 py-2 text-xs font-bold transition sm:text-sm',
                    activeTab === tab.id
                      ? 'bg-forest text-white shadow-sm'
                      : 'border border-line bg-canvas text-ink hover:border-leaf/40',
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 sm:mt-8">
            {productsLoading ? (
              <ProductGridSkeleton count={4} />
            ) : showcaseProducts.length > 0 ? (
              <div
                className={cn(
                  'grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3',
                  showcaseProducts.length === 3 ? 'xl:grid-cols-3' : 'xl:grid-cols-4',
                )}
              >
                {showcaseProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-line bg-canvas p-10 text-center">
                <p className="font-bold text-forest">No seeds in this collection yet.</p>
                <Button as={Link} to="/shop" variant="outline" className="mt-4">
                  Browse All Seeds
                </Button>
              </div>
            )}
          </div>

          <div className="mt-8 text-center">
            <Button as={Link} to="/shop" variant="outline">
              Explore Full Seed Catalog <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-forest py-12 text-white sm:py-16">
        <div className="absolute inset-0 opacity-30">
          <img
            src={midBanner?.image?.url || FALLBACK_MID}
            alt={midBanner?.image?.alt || 'Lush cultivated rows'}
            className="h-full w-full object-cover"
          />
        </div>
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="max-w-xl text-2xl font-extrabold sm:text-4xl">
            {midBanner?.title || 'Trusted Seeds for a Better Tomorrow'}
          </h2>
          {midBanner?.subtitle ? (
            <p className="mt-3 max-w-2xl text-sm text-white/85 sm:text-base">{midBanner.subtitle}</p>
          ) : null}
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {['Quality Assured', 'Research Based', 'Farmer Focused', 'Sustainable Farming'].map(
              (label) => (
                <div key={label} className="rounded-xl border border-white/10 bg-white/10 px-4 py-3 font-semibold backdrop-blur">
                  {label}
                </div>
              ),
            )}
          </div>
          <Button as={Link} to={midBanner?.href || '/about'} className="mt-8">
            {midBanner?.cta || 'Learn More'} →
          </Button>
        </div>
      </section>

      {cropGuides.length || blogPosts.length ? (
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-leaf">
                <BookOpen className="h-3.5 w-3.5" />
                Agronomy & Field Guidance
              </span>
              <h2 className="mt-1 text-2xl font-extrabold text-forest sm:text-3xl">
                Crop Guides & Sowing Advice
              </h2>
            </div>
            <div className="flex gap-4 text-sm font-bold">
              <Link to="/crop-guide" className="text-leaf hover:text-forest">
                All Crop Guides →
              </Link>
              <Link to="/blog" className="text-leaf hover:text-forest">
                Farming Blog →
              </Link>
            </div>
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {cropGuides.slice(0, 2).map((g) => (
              <Link
                key={g.id}
                to={`/crop-guide/${g.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="aspect-[16/10] overflow-hidden bg-canvas">
                  <img
                    src={g.coverUrl || PLACEHOLDER_IMAGE}
                    alt={g.title}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-leaf">
                    Crop Guide · {g.cropType}
                  </span>
                  <h3 className="mt-1 font-bold text-forest group-hover:text-leaf">{g.title}</h3>
                  <p className="mt-1.5 line-clamp-2 text-xs text-ink-muted">{g.excerpt}</p>
                </div>
              </Link>
            ))}
            {blogPosts.slice(0, 2).map((p) => (
              <Link
                key={p.id}
                to={`/blog/${p.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="aspect-[16/10] overflow-hidden bg-canvas">
                  <img
                    src={p.coverUrl || PLACEHOLDER_IMAGE}
                    alt={p.title}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                    Farming Blog
                  </span>
                  <h3 className="mt-1 font-bold text-forest group-hover:text-leaf">{p.title}</h3>
                  <p className="mt-1.5 line-clamp-2 text-xs text-ink-muted">{p.excerpt}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="bg-surface py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="text-2xl font-extrabold text-forest sm:text-3xl">Why Choose Tamim Seeds</h2>
          <div className="mt-8 grid gap-5 lg:grid-cols-3">
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
              {[
                { title: 'Premium Quality', body: 'Carefully selected varieties with strong germination.' },
                { title: 'Higher Yields', body: 'Hybrids and OP varieties built for Indian conditions.' },
                { title: 'Trusted by Farmers', body: 'Clear packs, honest pricing, repeat seasons.' },
                { title: 'A Greener Tomorrow', body: 'Responsible sourcing for lasting prosperity.' },
              ].map((item) => (
                <div key={item.title} className="rounded-2xl border border-line bg-canvas p-5">
                  <h3 className="font-bold text-forest">{item.title}</h3>
                  <p className="mt-2 text-sm text-ink-muted">{item.body}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-col justify-between rounded-2xl bg-forest p-6 text-white">
              <div>
                <div className="flex items-center gap-3.5">
                  <img
                    src="/owner-tamim.jpg"
                    alt="Nur Hasan Mondal — Owner of Tamim Seeds"
                    className="h-14 w-14 shrink-0 rounded-full border-2 border-gold/70 object-cover"
                  />
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
                      Founder & Owner
                    </p>
                    <p className="text-base font-extrabold text-white">Nur Hasan Mondal</p>
                  </div>
                </div>
                <h3 className="mt-4 text-2xl font-extrabold">Global Standards. Local Prosperity.</h3>
                <p className="mt-2.5 text-sm text-white/80">
                  Built for Indian farms with professional quality control and agronomic clarity.
                </p>
              </div>
              <Button as={Link} to="/about" className="mt-6 w-fit">
                Our Story →
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-canvas">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-4 py-8 sm:gap-6 sm:px-6 sm:py-10 lg:grid-cols-4">
          {[
            [stats.farmers, 'Happy Farmers'],
            [stats.products, 'Trusted Products'],
            [stats.states, 'Indian States'],
            [stats.satisfaction, 'Farmer Satisfaction'],
          ].map(([value, label]) => (
            <div key={label} className="text-center">
              <p className="text-2xl font-extrabold text-forest sm:text-3xl">{value}</p>
              <p className="mt-1 text-xs font-semibold text-ink-muted sm:text-sm">{label}</p>
            </div>
          ))}
        </div>
      </section>

      {testimonials.length > 0 ? (
        <section className="mx-auto max-w-3xl px-4 py-12 text-center sm:px-6 sm:py-16">
          <Quote className="mx-auto h-8 w-8 text-gold" />
          <div className="mt-4 grid items-center">
            {testimonials.map((t, idx) => {
              const isActive = idx === tIndex % testimonials.length
              return (
                <div
                  key={t.id || t.name || idx}
                  aria-hidden={!isActive}
                  className={cn(
                    'col-start-1 row-start-1 flex flex-col items-center justify-center transition-opacity duration-200',
                    isActive ? 'opacity-100' : 'pointer-events-none invisible opacity-0',
                  )}
                >
                  <p className="text-base font-medium leading-relaxed text-ink sm:text-xl">
                    “{t.quote}”
                  </p>
                  <div className="mt-6 flex items-center justify-center gap-3">
                    {t.photoUrl ? (
                      <img
                        src={t.photoUrl}
                        alt={t.name}
                        className="h-14 w-14 rounded-full object-cover"
                      />
                    ) : null}
                    <div className="text-left">
                      <p className="font-bold text-forest">{t.name}</p>
                      <p className="text-sm text-ink-muted">{t.location}</p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
          {testimonials.length > 1 ? (
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                aria-label="Previous testimonial"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface transition hover:border-forest"
                onClick={() =>
                  setTIndex((i) => (i - 1 + testimonials.length) % testimonials.length)
                }
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-1.5">
                {testimonials.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Show testimonial ${idx + 1}`}
                    onClick={() => setTIndex(idx)}
                    className={cn(
                      'h-2 rounded-full transition-all',
                      idx === tIndex % testimonials.length ? 'w-5 bg-forest' : 'w-2 bg-line',
                    )}
                  />
                ))}
              </div>
              <button
                type="button"
                aria-label="Next testimonial"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface transition hover:border-forest"
                onClick={() => setTIndex((i) => (i + 1) % testimonials.length)}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : null}
        </section>
      ) : null}

      <WhatsAppEnquirySection />
    </>
  )
}
