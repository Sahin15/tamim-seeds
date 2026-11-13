import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Filter, Search, Sprout, X } from 'lucide-react'
import { Seo } from '@/components/Seo'
import { Button } from '@/components/ui/Button'
import { ProductCard } from '@/components/ProductCard'
import { ProductGridSkeleton } from '@/components/ui/Skeleton'
import { fetchCategories, fetchProducts } from '@/lib/catalogApi'
import { cn } from '@/lib/utils'
import api from '@/lib/api'

const BADGE_OPTIONS = [
  { value: '', label: 'All collections' },
  { value: 'bestseller', label: 'Best sellers' },
  { value: 'popular', label: 'Popular picks' },
  { value: 'new', label: 'New arrivals' },
]

const PRICE_PRESETS = [
  { id: 'all', label: 'All prices', min: '', max: '' },
  { id: 'under-100', label: 'Under ₹100', min: '', max: '100' },
  { id: '100-200', label: '₹100 – ₹200', min: '100', max: '200' },
  { id: '200-plus', label: '₹200 & above', min: '200', max: '' },
]

async function fetchCategorySafe(slug) {
  const { data } = await api.get(`/categories/${slug}`)
  return data.data
}

export function ShopPage({ categorySlug: categorySlugProp, title, description }) {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [mobileFilters, setMobileFilters] = useState(false)

  const q = params.get('q') || ''
  const cropType = params.get('crop') || ''
  const badge = params.get('badge') || ''
  const minPrice = params.get('minPrice') || ''
  const maxPrice = params.get('maxPrice') || ''
  const sort = params.get('sort') || 'featured'
  const inStock = params.get('inStock') === '1'
  const featured = params.get('featured') === '1'
  const page = Math.max(1, Number(params.get('page') || 1))
  const limit = 12
  const categorySlug = categorySlugProp

  const [searchDraft, setSearchDraft] = useState(q)
  useEffect(() => {
    setSearchDraft(q)
  }, [q])

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => fetchCategories(false),
  })

  const { data, isLoading } = useQuery({
    queryKey: [
      'products',
      q,
      categorySlug,
      cropType,
      badge,
      minPrice,
      maxPrice,
      sort,
      inStock,
      featured,
      page,
    ],
    queryFn: () =>
      fetchProducts({
        q: q || undefined,
        category: categorySlug || undefined,
        cropType: cropType || undefined,
        badge: badge || undefined,
        minPrice: minPrice || undefined,
        maxPrice: maxPrice || undefined,
        sort,
        inStock: inStock ? '1' : undefined,
        featured: featured ? '1' : undefined,
        page,
        limit,
      }),
  })

  const products = data?.data || []
  const meta = data?.meta || { page: 1, limit, total: products.length, totalPages: 1, cropTypes: [] }
  const cropTypes = meta.cropTypes || []

  function updateParams(patch, { resetPage = true } = {}) {
    const next = new URLSearchParams(params)
    Object.entries(patch).forEach(([key, value]) => {
      if (!value) next.delete(key)
      else next.set(key, String(value))
    })
    if (resetPage) next.delete('page')
    setParams(next)
  }

  function clearAllFilters() {
    setSearchDraft('')
    if (categorySlug) {
      navigate('/shop')
      return
    }
    setParams(new URLSearchParams())
  }

  const activePricePreset =
    PRICE_PRESETS.find((p) => p.min === minPrice && p.max === maxPrice)?.id || 'all'

  const activeChips = []
  if (q) activeChips.push({ key: 'q', label: `Search: “${q}”`, clear: () => updateParams({ q: '' }) })
  if (cropType)
    activeChips.push({ key: 'crop', label: `Crop: ${cropType}`, clear: () => updateParams({ crop: '' }) })
  if (badge)
    activeChips.push({ key: 'badge', label: `Collection: ${badge}`, clear: () => updateParams({ badge: '' }) })
  if (featured)
    activeChips.push({ key: 'featured', label: 'Featured only', clear: () => updateParams({ featured: '' }) })
  if (minPrice || maxPrice)
    activeChips.push({
      key: 'price',
      label: PRICE_PRESETS.find((p) => p.id === activePricePreset)?.label || 'Filtered price',
      clear: () => updateParams({ minPrice: '', maxPrice: '' }),
    })
  if (inStock)
    activeChips.push({ key: 'inStock', label: 'In stock only', clear: () => updateParams({ inStock: '' }) })

  const heading = title || (q ? `Results for “${q}”` : 'All Seeds')
  const startIdx = meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1
  const endIdx = Math.min(meta.total, meta.page * meta.limit)

  const Filters = (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          updateParams({ q: searchDraft.trim() })
          setMobileFilters(false)
        }}
      >
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">Refine Search</p>
        <div className="mt-2 flex items-center rounded-lg border border-line bg-white px-2.5">
          <Search className="h-4 w-4 shrink-0 text-ink-muted" />
          <input
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            placeholder="Variety, crop, attribute..."
            className="min-h-10 w-full bg-transparent px-2 text-sm outline-none"
          />
          {searchDraft ? (
            <button
              type="button"
              aria-label="Clear search term"
              onClick={() => {
                setSearchDraft('')
                if (q) updateParams({ q: '' })
              }}
              className="p-1 text-ink-muted hover:text-forest"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </form>

      <div>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">Category</p>
        <div className="mt-2 flex flex-col gap-1">
          <Link
            to="/shop"
            className={cn(
              'rounded-md px-2.5 py-2 text-sm transition',
              !categorySlug ? 'bg-leaf/10 font-bold text-leaf' : 'text-ink-muted hover:bg-canvas',
            )}
            onClick={() => setMobileFilters(false)}
          >
            All categories
          </Link>
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/category/${cat.slug}`}
              className={cn(
                'rounded-md px-2.5 py-2 text-sm transition',
                categorySlug === cat.slug
                  ? 'bg-leaf/10 font-bold text-leaf'
                  : 'text-ink-muted hover:bg-canvas',
              )}
              onClick={() => setMobileFilters(false)}
            >
              {cat.name}
            </Link>
          ))}
        </div>
      </div>

      {cropTypes.length > 0 ? (
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">Crop Type</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {cropTypes.map((c) => {
              const selected = cropType.toLowerCase() === c.toLowerCase()
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => updateParams({ crop: selected ? '' : c })}
                  className={cn(
                    'rounded-full border px-3 py-1 text-xs font-semibold transition',
                    selected
                      ? 'border-forest bg-forest text-white'
                      : 'border-line bg-white text-ink-muted hover:border-leaf/50 hover:text-forest',
                  )}
                >
                  {c}
                </button>
              )
            })}
          </div>
        </div>
      ) : null}

      <div>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">Collection</p>
        <div className="mt-2 space-y-1">
          {BADGE_OPTIONS.map((opt) => (
            <button
              key={opt.value || 'all'}
              type="button"
              onClick={() => updateParams({ badge: opt.value })}
              className={cn(
                'block w-full rounded-md px-2.5 py-1.5 text-left text-sm transition',
                badge === opt.value
                  ? 'bg-leaf/10 font-bold text-leaf'
                  : 'text-ink-muted hover:bg-canvas',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">Price Range</p>
        <div className="mt-2 space-y-1">
          {PRICE_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => updateParams({ minPrice: p.min, maxPrice: p.max })}
              className={cn(
                'block w-full rounded-md px-2.5 py-1.5 text-left text-sm transition',
                activePricePreset === p.id
                  ? 'bg-leaf/10 font-bold text-leaf'
                  : 'text-ink-muted hover:bg-canvas',
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2 border-t border-line pt-4">
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={featured}
            onChange={(e) => updateParams({ featured: e.target.checked ? '1' : '' })}
            className="h-4 w-4 accent-leaf"
          />
          Featured varieties only
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={inStock}
            onChange={(e) => updateParams({ inStock: e.target.checked ? '1' : '' })}
            className="h-4 w-4 accent-leaf"
          />
          In stock only
        </label>
      </div>
    </div>
  )

  return (
    <>
      <Seo title={heading} description={description} />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <nav className="mb-3 text-xs text-ink-muted sm:text-sm">
          <Link to="/" className="hover:text-forest">
            Home
          </Link>{' '}
          /{' '}
          <Link to="/shop" className="hover:text-forest">
            Shop
          </Link>
          {title ? <> / <span className="font-semibold text-forest">{title}</span></> : null}
        </nav>

        <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold text-forest sm:text-3xl">{heading}</h1>
            <p className="mt-1.5 text-sm text-ink-muted sm:text-base">
              {description ? `${description} · ` : ''}
              {isLoading
                ? 'Loading seed varieties…'
                : meta.total > 0
                  ? `Showing ${startIdx}–${endIdx} of ${meta.total} varieties`
                  : '0 varieties match these filters'}
            </p>
          </div>
          <div className="flex w-full gap-3 sm:w-auto">
            <button
              type="button"
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md border border-line bg-surface px-4 text-sm font-semibold text-forest sm:flex-none lg:hidden"
              onClick={() => setMobileFilters(true)}
            >
              <Filter className="h-4 w-4" />
              Filters{activeChips.length ? ` (${activeChips.length})` : ''}
            </button>
            <select
              aria-label="Sort products"
              value={sort}
              onChange={(e) => updateParams({ sort: e.target.value })}
              className="min-h-11 min-w-0 flex-1 rounded-md border border-line bg-surface px-3 text-sm font-semibold sm:flex-none"
            >
              <option value="featured">Featured</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
              <option value="rating">Top rated</option>
              <option value="newest">Newest</option>
            </select>
          </div>
        </div>

        {activeChips.length > 0 || categorySlug ? (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {categorySlug ? (
              <Link
                to="/shop"
                className="inline-flex items-center gap-1.5 rounded-full bg-forest px-3 py-1 text-xs font-bold text-white"
              >
                Category: {title || categorySlug}
                <X className="h-3.5 w-3.5" />
              </Link>
            ) : null}
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.clear}
                className="inline-flex items-center gap-1.5 rounded-full border border-leaf/30 bg-leaf/10 px-3 py-1 text-xs font-bold text-forest hover:bg-leaf/20"
              >
                {chip.label}
                <X className="h-3.5 w-3.5" />
              </button>
            ))}
            <button
              type="button"
              onClick={clearAllFilters}
              className="px-2 py-1 text-xs font-bold text-leaf underline hover:text-forest"
            >
              Clear all
            </button>
          </div>
        ) : null}

        <div className="mt-8 grid gap-6 lg:mt-10 lg:grid-cols-[240px_1fr] lg:gap-8">
          <aside className="hidden h-fit rounded-2xl border border-line bg-surface p-5 lg:sticky lg:top-24 lg:block">
            {Filters}
          </aside>

          <div>
            {isLoading ? (
              <ProductGridSkeleton count={6} className="xl:grid-cols-3" />
            ) : products.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center sm:p-14">
                <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-canvas text-leaf">
                  <Sprout className="h-7 w-7" />
                </span>
                <h2 className="mt-4 text-xl font-extrabold text-forest">
                  No seed varieties match your filters
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
                  Try removing a price or crop filter, or search for popular crops like Tomato,
                  Chilli, Okra, or Marigold.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Button variant="forest" onClick={clearAllFilters}>
                    Reset all filters
                  </Button>
                  <Button as={Link} to="/crop-guide" variant="outline">
                    Browse Crop Guides
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3">
                  {products.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>

                {meta.totalPages > 1 ? (
                  <div className="mt-10 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      disabled={meta.page <= 1}
                      onClick={() => updateParams({ page: meta.page - 1 }, { resetPage: false })}
                      className="inline-flex h-10 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-forest disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" /> Prev
                    </button>
                    {Array.from({ length: meta.totalPages }, (_, i) => i + 1).map((pNum) => (
                      <button
                        key={pNum}
                        type="button"
                        onClick={() => updateParams({ page: pNum }, { resetPage: false })}
                        className={cn(
                          'h-10 min-w-10 rounded-lg px-3 text-sm font-bold transition',
                          pNum === meta.page
                            ? 'bg-forest text-white'
                            : 'border border-line bg-surface text-ink hover:bg-canvas',
                        )}
                      >
                        {pNum}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={meta.page >= meta.totalPages}
                      onClick={() => updateParams({ page: meta.page + 1 }, { resetPage: false })}
                      className="inline-flex h-10 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-forest disabled:opacity-40"
                    >
                      Next <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      </div>

      {mobileFilters ? (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <button
            type="button"
            aria-label="Close filters"
            className="absolute inset-0 bg-ink/40"
            onClick={() => setMobileFilters(false)}
          />
          <div className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-2xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
              <span className="text-base font-extrabold text-forest">Filters</span>
              <button
                type="button"
                aria-label="Close filters"
                onClick={() => setMobileFilters(false)}
                className="p-1 text-ink-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {Filters}
            <div className="mt-6 flex gap-3">
              <Button variant="outline" className="flex-1" onClick={clearAllFilters}>
                Clear
              </Button>
              <Button
                variant="forest"
                className="flex-1"
                onClick={() => setMobileFilters(false)}
              >
                Show {meta.total} results
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}

export function CategoryPage() {
  const { slug } = useParams()
  const { data: category, isError, isLoading } = useQuery({
    queryKey: ['category', slug],
    queryFn: () => fetchCategorySafe(slug),
  })
  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <ProductGridSkeleton count={6} />
      </div>
    )
  }
  if (isError || !category) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-3xl font-extrabold text-forest">Category not found</h1>
        <p className="mt-3 text-ink-muted">
          This seed category may have moved or is temporarily unavailable.
        </p>
        <Button as={Link} to="/shop" variant="forest" className="mt-6">
          Browse All Seeds
        </Button>
      </div>
    )
  }
  return (
    <ShopPage categorySlug={category.slug} title={category.name} description={category.description} />
  )
}

export function SearchPage() {
  const [params] = useSearchParams()
  const q = params.get('q') || ''
  return <ShopPage title={q ? `Search: ${q}` : 'Search'} description="Matching seeds and varieties" />
}
