import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion, useScroll, useTransform } from 'framer-motion'
import { ArrowRight, Sprout, ShieldCheck, FlaskConical, Leaf } from 'lucide-react'
import { useRef } from 'react'
import { Button } from '@/components/ui/Button'
import { fetchLandingPage } from '@/lib/catalogApi'
import { cn, formatInr } from '@/lib/utils'
import { Helmet } from 'react-helmet-async'

const fadeUp = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-10% 0px' },
  transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
}

function CampaignProduct({ product }) {
  return (
    <Link
      to={`/product/${product.slug}`}
      className="group relative block overflow-hidden rounded-2xl bg-white/5 ring-1 ring-white/15"
    >
      <div className="aspect-[4/5] overflow-hidden">
        <img
          src={product.primaryImage?.url || '/placeholder-seed.svg'}
          alt={product.name}
          className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
          loading="lazy"
        />
      </div>
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-forest-dark via-forest-dark/80 to-transparent p-4 pt-16">
        <p className="text-sm font-bold text-white">{product.name}</p>
        <p className="mt-1 text-xs text-white/70">{product.attributeLine}</p>
        {product.priceFromPaise != null ? (
          <p className="mt-2 text-sm font-extrabold text-gold">{formatInr(product.priceFromPaise)}</p>
        ) : null}
      </div>
    </Link>
  )
}

export function CampaignLandingPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['landing-page'],
    queryFn: fetchLandingPage,
  })
  const heroRef = useRef(null)
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  })
  const heroY = useTransform(scrollYProgress, [0, 1], ['0%', '18%'])
  const heroScale = useTransform(scrollYProgress, [0, 1], [1, 1.08])

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-forest text-white">
        <Sprout className="h-8 w-8 animate-pulse text-gold" />
      </div>
    )
  }

  if (isError || !data) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-forest px-4 text-center text-white">
        <h1 className="text-2xl font-extrabold">Campaign page unavailable</h1>
        <Button as={Link} to="/shop">
          Go to shop
        </Button>
      </div>
    )
  }

  const overlay = Math.min(90, Math.max(40, data.heroOverlayStrength || 70))

  return (
    <div className="min-h-dvh overflow-x-hidden bg-[#07140f] text-white">
      <Helmet>
        <title>{data.seoTitle || `${data.brandName} · Premium Seed Campaign`}</title>
        <meta name="description" content={data.seoDescription || ''} />
      </Helmet>

      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#07140f]/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/lp" className="flex min-w-0 items-center gap-2">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-gold text-forest">
              <Sprout className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-extrabold tracking-[0.12em] uppercase sm:text-base">
                {data.brandName}
              </span>
              <span className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-gold/90 sm:block">
                {data.legalLine}
              </span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="hidden text-xs font-semibold text-white/70 hover:text-white sm:inline"
            >
              Main site
            </Link>
            <Button as={Link} to={data.stickyCtaHref || '/shop'} size="sm" className="rounded-full px-4">
              {data.stickyCtaLabel || 'Shop now'}
            </Button>
          </div>
        </div>
      </header>

      <section ref={heroRef} className="relative min-h-dvh overflow-hidden">
        <motion.div style={{ y: heroY, scale: heroScale }} className="absolute inset-0">
          <img
            src={data.heroImageUrl}
            alt=""
            className="h-full w-full object-cover"
          />
        </motion.div>
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(105deg, rgba(7,20,15,${overlay / 100}) 0%, rgba(27,67,50,${(overlay - 15) / 100}) 48%, rgba(7,20,15,0.35) 100%)`,
          }}
        />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(244,196,48,0.22),transparent_45%)]" />

        <div className="relative mx-auto flex min-h-dvh max-w-7xl flex-col justify-end px-4 pb-16 pt-28 sm:justify-center sm:px-6 sm:pb-24 sm:pt-24">
          <motion.div
            initial={{ opacity: 0, y: 32 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-3xl"
          >
            <p className="text-xs font-bold uppercase tracking-[0.28em] text-gold sm:text-sm">
              {data.heroEyebrow}
            </p>
            <h1 className="mt-4 font-extrabold leading-[0.95] tracking-tight text-[clamp(2.6rem,12vw,5.75rem)]">
              <span className="block text-gold">{data.brandName}</span>
              <span className="mt-2 block text-white">{data.heroHeadline}</span>
            </h1>
            <p className="mt-5 max-w-xl text-base text-white/85 sm:text-lg">{data.heroSubheadline}</p>
            <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Button
                as={Link}
                to={data.primaryCta?.href || '/shop'}
                size="lg"
                className="w-full rounded-full text-base sm:w-auto"
              >
                {data.primaryCta?.label || 'Shop now'} <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                as={Link}
                to={data.secondaryCta?.href || '/about'}
                variant="secondary"
                size="lg"
                className="w-full rounded-full sm:w-auto"
              >
                {data.secondaryCta?.label || 'Learn more'}
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="relative border-y border-white/10 bg-forest">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-4 py-8 sm:gap-6 sm:px-6 sm:py-10 lg:grid-cols-4">
          {(data.stats || []).map((stat, i) => (
            <motion.div
              key={`${stat.label}-${i}`}
              {...fadeUp}
              transition={{ ...fadeUp.transition, delay: i * 0.06 }}
              className="text-center"
            >
              <p className="text-3xl font-extrabold text-gold sm:text-4xl">{stat.value}</p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-white/70 sm:text-sm">
                {stat.label}
              </p>
            </motion.div>
          ))}
        </div>
      </section>

      <section className="relative overflow-hidden bg-[#0b1f17] py-16 sm:py-24">
        <div className="absolute -left-20 top-10 h-64 w-64 rounded-full bg-leaf/20 blur-3xl" />
        <div className="absolute -right-16 bottom-0 h-72 w-72 rounded-full bg-gold/10 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16">
          <motion.div {...fadeUp} className="relative overflow-hidden rounded-[2rem]">
            <img
              src={data.storyImageUrl}
              alt=""
              className="aspect-[4/5] w-full object-cover sm:aspect-[5/6]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-forest-dark/70 to-transparent" />
          </motion.div>
          <motion.div {...fadeUp}>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-gold">{data.storyEyebrow}</p>
            <h2 className="mt-3 text-3xl font-extrabold leading-tight sm:text-5xl">{data.storyTitle}</h2>
            <p className="mt-5 text-base leading-relaxed text-white/80 sm:text-lg">{data.storyBody}</p>
            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              {[
                { icon: ShieldCheck, label: 'Quality assured' },
                { icon: FlaskConical, label: 'Lab verified' },
                { icon: Leaf, label: 'Farmer focused' },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl bg-white/5 px-4 py-4 ring-1 ring-white/10">
                  <item.icon className="h-5 w-5 text-gold" />
                  <p className="mt-2 text-sm font-bold">{item.label}</p>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      <section className="bg-[#07140f] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <motion.div {...fadeUp} className="max-w-2xl">
            <h2 className="text-3xl font-extrabold sm:text-5xl">{data.pillarsTitle}</h2>
            <p className="mt-3 text-white/75 sm:text-lg">{data.pillarsSubtitle}</p>
          </motion.div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {(data.pillars || []).map((pillar, i) => (
              <motion.article
                key={`${pillar.title}-${i}`}
                {...fadeUp}
                transition={{ ...fadeUp.transition, delay: i * 0.08 }}
                className="group overflow-hidden rounded-[1.75rem] bg-forest ring-1 ring-white/10"
              >
                {pillar.imageUrl ? (
                  <div className="aspect-[16/10] overflow-hidden">
                    <img
                      src={pillar.imageUrl}
                      alt=""
                      className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                      loading="lazy"
                    />
                  </div>
                ) : null}
                <div className="p-5 sm:p-6">
                  <h3 className="text-xl font-extrabold text-gold">{pillar.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/75">{pillar.body}</p>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-white/10 bg-forest py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <motion.div {...fadeUp}>
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-gold">
                {data.showcaseEyebrow}
              </p>
              <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">{data.showcaseTitle}</h2>
              <p className="mt-2 max-w-xl text-white/75">{data.showcaseSubtitle}</p>
            </motion.div>
            <Button as={Link} to={data.showcaseCta?.href || '/shop'} variant="secondary" className="rounded-full">
              {data.showcaseCta?.label || 'Browse'} <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
            {(data.featuredProducts || []).map((product) => (
              <CampaignProduct key={product.id} product={product} />
            ))}
          </div>
          {(data.highlights || []).length ? (
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {data.highlights.map((h, i) => (
                <Link
                  key={`${h.title}-${i}`}
                  to={h.href || '/shop'}
                  className={cn(
                    'relative overflow-hidden rounded-[1.75rem] min-h-[14rem] sm:min-h-[16rem]',
                  )}
                >
                  <img src={h.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-r from-forest-dark/90 via-forest/70 to-transparent" />
                  <div className="relative flex h-full flex-col justify-end p-6">
                    <h3 className="text-2xl font-extrabold">{h.title}</h3>
                    <p className="mt-2 max-w-sm text-sm text-white/80">{h.body}</p>
                    <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-gold">
                      Explore <ArrowRight className="h-4 w-4" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <section className="bg-[#0b1f17] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <motion.div {...fadeUp} className="text-center">
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-gold">{data.voicesEyebrow}</p>
            <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">{data.voicesTitle}</h2>
          </motion.div>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {(data.voices || []).map((voice, i) => (
              <motion.blockquote
                key={`${voice.name}-${i}`}
                {...fadeUp}
                className="rounded-[1.75rem] bg-white/5 p-6 ring-1 ring-white/10 sm:p-8"
              >
                <p className="text-lg font-medium leading-relaxed text-white/90 sm:text-xl">
                  “{voice.quote}”
                </p>
                <div className="mt-6 flex items-center gap-3">
                  {voice.photoUrl ? (
                    <img
                      src={voice.photoUrl}
                      alt={voice.name}
                      className="h-12 w-12 rounded-full object-cover ring-2 ring-gold/40"
                    />
                  ) : null}
                  <div>
                    <p className="font-bold text-gold">{voice.name}</p>
                    <p className="text-sm text-white/60">{voice.location}</p>
                  </div>
                </div>
              </motion.blockquote>
            ))}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden py-16 sm:py-24">
        <img
          src={data.offerImageUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-forest/85" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(244,196,48,0.25),transparent_55%)]" />
        <div className="relative mx-auto max-w-3xl px-4 text-center sm:px-6">
          <motion.div {...fadeUp}>
            <span className="inline-block rounded-full bg-gold px-4 py-1 text-xs font-extrabold uppercase tracking-[0.18em] text-forest">
              {data.offerBadge}
            </span>
            <h2 className="mt-5 text-3xl font-extrabold sm:text-5xl">{data.offerTitle}</h2>
            <p className="mt-4 text-base text-white/85 sm:text-lg">{data.offerBody}</p>
            <Button
              as={Link}
              to={data.offerCta?.href || '/shop'}
              size="lg"
              className="mt-8 rounded-full"
            >
              {data.offerCta?.label || 'Shop offer'} <ArrowRight className="h-4 w-4" />
            </Button>
          </motion.div>
        </div>
      </section>

      <section className="bg-[#07140f] py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <motion.div {...fadeUp}>
            <h2 className="text-3xl font-extrabold sm:text-5xl">{data.finalTitle}</h2>
            <p className="mt-4 text-white/75 sm:text-lg">{data.finalBody}</p>
            <Button
              as={Link}
              to={data.finalCta?.href || '/shop'}
              size="lg"
              className="mt-8 rounded-full"
            >
              {data.finalCta?.label || 'Shop now'} <ArrowRight className="h-4 w-4" />
            </Button>
          </motion.div>
        </div>
      </section>

      <footer className="border-t border-white/10 px-4 py-8 text-center sm:px-6">
        <p className="text-xs text-white/50">{data.footerNote}</p>
        <div className="mt-3 flex justify-center gap-4 text-xs font-semibold text-white/60">
          <Link to="/about" className="hover:text-gold">
            About
          </Link>
          <Link to="/contact" className="hover:text-gold">
            Contact
          </Link>
          <Link to="/shop" className="hover:text-gold">
            Shop
          </Link>
        </div>
      </footer>

      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-[#07140f]/90 p-3 backdrop-blur-md sm:hidden pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Button as={Link} to={data.stickyCtaHref || '/shop'} className="w-full rounded-full">
          {data.stickyCtaLabel || 'Shop now'} <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}
