import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  Bell,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Headphones,
  Heart,
  Home,
  Info,
  Menu,
  Newspaper,
  PackageSearch,
  Phone,
  Search,
  ShoppingBag,
  ShoppingCart,
  Sprout,
  Truck,
  User,
  X,
} from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchCategories, fetchConfig, fetchProducts } from '@/lib/catalogApi'
import { useAuthStore } from '@/stores/auth'
import { useCartStore, useUiStore, useWishlistStore } from '@/stores/cart'
import { cn, formatInr } from '@/lib/utils'
import api from '@/lib/api'

const PLACEHOLDER_IMAGE = '/placeholder-seed.svg'

function NavDropdown({ label, open, onOpenChange, children, triggerTo }) {
  const rootRef = useRef(null)
  const closeTimer = useRef(null)

  useEffect(() => {
    if (!open) return undefined

    function onPointerDown(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        onOpenChange(false)
      }
    }

    function onKeyDown(e) {
      if (e.key === 'Escape') onOpenChange(false)
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onOpenChange])

  useEffect(() => () => clearTimeout(closeTimer.current), [])

  const TriggerTag = triggerTo ? Link : 'button'
  const triggerProps = triggerTo ? { to: triggerTo } : { type: 'button' }

  function openMenu() {
    clearTimeout(closeTimer.current)
    onOpenChange(true)
  }

  function scheduleClose() {
    clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(() => onOpenChange(false), 180)
  }

  return (
    <div
      ref={rootRef}
      className="relative"
      onMouseEnter={openMenu}
      onMouseLeave={scheduleClose}
    >
      <TriggerTag
        {...triggerProps}
        className="inline-flex items-center gap-1 text-sm font-semibold text-ink transition hover:text-leaf"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={(e) => {
          if (!triggerTo) e.preventDefault()
          clearTimeout(closeTimer.current)
          onOpenChange(!open)
        }}
      >
        {label}
        <ChevronDown className={cn('h-3.5 w-3.5 transition', open && 'rotate-180')} />
      </TriggerTag>

      {open ? (
        <div
          className="absolute left-0 top-full z-[100] min-w-[14rem] pt-2"
          onMouseEnter={openMenu}
          onMouseLeave={scheduleClose}
        >
          <div role="menu" className="rounded-xl border border-line bg-white p-2 shadow-xl">
            {children}
          </div>
        </div>
      ) : null}
    </div>
  )
}

function SearchBox({ query, setQuery, onSubmit, onSelectResult, className }) {
  const [focused, setFocused] = useState(false)
  const [debounced, setDebounced] = useState('')
  const containerRef = useRef(null)

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(query.trim()), 220)
    return () => window.clearTimeout(id)
  }, [query])

  useEffect(() => {
    function onPointerDown(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setFocused(false)
      }
    }
    function onKeyDown(e) {
      if (e.key === 'Escape') setFocused(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  const showSuggestions = focused && debounced.length >= 2

  const { data: searchRes, isFetching } = useQuery({
    queryKey: ['instant-search', debounced],
    queryFn: () => fetchProducts({ q: debounced, limit: 5 }),
    enabled: debounced.length >= 2,
  })

  const hits = searchRes?.data || []

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <form onSubmit={(e) => {
        setFocused(false)
        onSubmit(e)
      }}>
        <div className="flex items-center rounded-full border border-line bg-canvas px-3 transition focus-within:border-leaf focus-within:bg-white">
          <Search className="h-4 w-4 shrink-0 text-ink-muted" />
          <input
            value={query}
            onFocus={() => setFocused(true)}
            onChange={(e) => {
              setQuery(e.target.value)
              setFocused(true)
            }}
            placeholder="Search tomato, chilli, okra, hybrid..."
            className="min-h-10 w-full bg-transparent px-2.5 text-sm outline-none sm:min-h-11"
          />
          {query ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery('')}
              className="rounded-full p-1 text-ink-muted hover:text-forest"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </form>

      {showSuggestions ? (
        <div className="absolute inset-x-0 top-full z-[95] mt-2 overflow-hidden rounded-2xl border border-line bg-white shadow-2xl">
          {isFetching ? (
            <p className="px-4 py-3 text-xs font-semibold text-ink-muted">Searching varieties…</p>
          ) : hits.length > 0 ? (
            <>
              <ul className="divide-y divide-line">
                {hits.map((p) => (
                  <li key={p.id}>
                    <Link
                      to={`/product/${p.slug}`}
                      onClick={() => {
                        setFocused(false)
                        onSelectResult?.()
                      }}
                      className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-canvas"
                    >
                      <img
                        src={p.primaryImage?.url || PLACEHOLDER_IMAGE}
                        alt={p.name}
                        className="h-11 w-11 shrink-0 rounded-lg object-cover bg-canvas"
                        onError={(e) => {
                          if (e.currentTarget.dataset.fallback) return
                          e.currentTarget.dataset.fallback = '1'
                          e.currentTarget.src = PLACEHOLDER_IMAGE
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-forest">{p.name}</p>
                        <p className="truncate text-xs text-ink-muted">
                          {p.cropType}
                          {p.defaultVariant?.packLabel ? ` · From ${p.defaultVariant.packLabel}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-extrabold text-forest tabular">
                        {formatInr(p.priceFromPaise)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                to={`/search?q=${encodeURIComponent(debounced)}`}
                onClick={() => {
                  setFocused(false)
                  onSelectResult?.()
                }}
                className="block border-t border-line bg-canvas px-4 py-2.5 text-center text-xs font-bold text-leaf hover:text-forest"
              >
                View all results for “{debounced}” →
              </Link>
            </>
          ) : (
            <p className="px-4 py-3 text-xs text-ink-muted">
              No seeds matching “{debounced}”. Try crop names like Tomato or Chilli.
            </p>
          )}
        </div>
      ) : null}
    </div>
  )
}

export function Header() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [menuOpen, setMenuOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [shopOpen, setShopOpen] = useState(false)
  const [catOpen, setCatOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [mobileCatsOpen, setMobileCatsOpen] = useState(true)
  const notifRef = useRef(null)

  const user = useAuthStore((s) => s.user)
  const itemCount = useCartStore((s) => s.items.reduce((n, i) => n + i.quantity, 0))
  const subtotalPaise = useCartStore((s) => s.items.reduce((n, i) => n + i.pricePaise * i.quantity, 0))
  const openCartDrawer = useUiStore((s) => s.openCartDrawer)
  const wishCount = useWishlistStore((s) => s.ids.length)

  const { data: config } = useQuery({ queryKey: ['config'], queryFn: fetchConfig })
  const { data: categories = [], isError: categoriesError } = useQuery({
    queryKey: ['categories'],
    queryFn: () => fetchCategories(false),
  })
  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications', user?.id],
    queryFn: async () => (await api.get('/notifications')).data.data,
    enabled: Boolean(user),
  })

  const unreadCount = notifications.filter((n) => n.status !== 'read').length
  const freeAbovePaise = config?.shipping?.freeAbovePaise ?? 150000

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [menuOpen])

  useEffect(() => {
    if (menuOpen) setMobileCatsOpen(true)
  }, [menuOpen])

  useEffect(() => {
    if (!notifOpen) return undefined
    function onPointerDown(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false)
    }
    function onKeyDown(e) {
      if (e.key === 'Escape') setNotifOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [notifOpen])

  function onSearch(e) {
    e.preventDefault()
    const q = query.trim()
    if (!q) return
    setMenuOpen(false)
    navigate(`/search?q=${encodeURIComponent(q)}`)
  }

  function closeMenus() {
    setShopOpen(false)
    setCatOpen(false)
    setNotifOpen(false)
  }

  function closeMobileNav() {
    setMenuOpen(false)
    closeMenus()
  }

  async function openNotification(n) {
    setNotifOpen(false)
    if (n.status !== 'read') {
      try {
        await api.post(`/notifications/${n.id}/read`)
        qc.invalidateQueries({ queryKey: ['notifications', user?.id] })
      } catch {}
    }
    if (n.data?.orderId) navigate(`/account/orders/${n.data.orderId}`)
  }

  return (
    <header className="no-print sticky top-0 z-50 overflow-visible">
      <div className="bg-forest text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-3 py-2 text-[11px] sm:px-6 sm:text-xs">
          <p className="flex items-center gap-1.5 truncate font-medium tracking-wide">
            <Truck className="h-3.5 w-3.5 shrink-0 text-gold" />
            <span className="truncate">
              Free shipping above {formatInr(freeAbovePaise)} · {config?.slogan || 'Growing a Greener Tomorrow'}
            </span>
          </p>
          <div className="hidden items-center gap-4 sm:flex shrink-0">
            <Link to="/crop-guide" className="hover:text-gold">
              Crop Guide
            </Link>
            <Link to="/farmer-support" className="hover:text-gold">
              Farmer Support
            </Link>
            <Link to="/track-order" className="hover:text-gold">
              Track Order
            </Link>
            <Link to="/contact" className="hover:text-gold">
              Contact
            </Link>
            <span className="rounded bg-white/10 px-2 py-0.5 font-semibold">INR</span>
          </div>
          <span className="rounded bg-white/10 px-2 py-0.5 font-semibold sm:hidden">INR</span>
        </div>
      </div>

      <div className="relative z-50 overflow-visible border-b border-line bg-surface/95 backdrop-blur">
        <div className="relative z-50 mx-auto max-w-7xl px-3 py-2.5 sm:px-6 sm:py-3">
          <div className="flex items-center justify-between gap-1.5 sm:gap-3 lg:gap-5">
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
              <button
                type="button"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-forest sm:min-h-11 sm:min-w-11 lg:hidden"
                onClick={() => setMenuOpen(true)}
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>

              <Link
                to="/"
                className="flex shrink-0 items-center gap-2"
                onClick={closeMenus}
              >
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-forest text-gold sm:h-10 sm:w-10">
                  <Sprout className="h-4 w-4 sm:h-5 sm:w-5" />
                </span>
                <span className="leading-tight">
                  <span className="block whitespace-nowrap text-[15px] font-extrabold tracking-wide text-forest sm:text-lg">
                    TAMIM SEEDS
                  </span>
                  <span className="hidden truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted sm:block">
                    {config?.tagline || 'Seeds of Premium Quality'}
                  </span>
                </span>
              </Link>
            </div>

            <nav className="relative z-50 hidden items-center gap-5 overflow-visible lg:flex">
              <NavLink
                to="/"
                onClick={closeMenus}
                className={({ isActive }) =>
                  cn('text-sm font-semibold', isActive ? 'text-leaf' : 'text-ink hover:text-leaf')
                }
              >
                Home
              </NavLink>

              <NavDropdown
                label="Shop"
                open={shopOpen}
                onOpenChange={(next) => {
                  setShopOpen(next)
                  if (next) setCatOpen(false)
                }}
                triggerTo="/shop"
              >
                <Link
                  to="/shop"
                  role="menuitem"
                  className="block rounded-lg px-3 py-2 text-sm font-semibold text-ink hover:bg-canvas hover:text-forest"
                  onClick={closeMenus}
                >
                  All seeds
                </Link>
                <Link
                  to="/shop?featured=1"
                  role="menuitem"
                  className="block rounded-lg px-3 py-2 text-sm text-ink hover:bg-canvas hover:text-forest"
                  onClick={closeMenus}
                >
                  Featured picks
                </Link>
                <Link
                  to="/shop?badge=bestseller"
                  role="menuitem"
                  className="block rounded-lg px-3 py-2 text-sm text-ink hover:bg-canvas hover:text-forest"
                  onClick={closeMenus}
                >
                  Best sellers
                </Link>
                <Link
                  to="/shop?badge=new"
                  role="menuitem"
                  className="block rounded-lg px-3 py-2 text-sm text-ink hover:bg-canvas hover:text-forest"
                  onClick={closeMenus}
                >
                  New arrivals
                </Link>
              </NavDropdown>

              <NavDropdown
                label="Categories"
                open={catOpen}
                onOpenChange={(next) => {
                  setCatOpen(next)
                  if (next) setShopOpen(false)
                }}
              >
                {categories.length ? (
                  categories.map((c) => (
                    <Link
                      key={c.id}
                      to={`/category/${c.slug}`}
                      role="menuitem"
                      className="block rounded-lg px-3 py-2 text-sm hover:bg-canvas hover:text-forest"
                      onClick={closeMenus}
                    >
                      {c.name}
                    </Link>
                  ))
                ) : (
                  <p className="px-3 py-2 text-sm text-ink-muted">
                    {categoriesError ? 'Could not load categories' : 'Loading categories…'}
                  </p>
                )}
                <Link
                  to="/shop"
                  role="menuitem"
                  className="mt-1 block rounded-lg border-t border-line px-3 py-2 text-sm font-semibold text-leaf hover:bg-canvas"
                  onClick={closeMenus}
                >
                  View all →
                </Link>
              </NavDropdown>

              <NavLink
                to="/crop-guide"
                onClick={closeMenus}
                className={({ isActive }) =>
                  cn('text-sm font-semibold', isActive ? 'text-leaf' : 'text-ink hover:text-leaf')
                }
              >
                Crop Guide
              </NavLink>
              <NavLink
                to="/blog"
                onClick={closeMenus}
                className={({ isActive }) =>
                  cn('text-sm font-semibold', isActive ? 'text-leaf' : 'text-ink hover:text-leaf')
                }
              >
                Blog
              </NavLink>
              <NavLink
                to="/about"
                onClick={closeMenus}
                className={({ isActive }) =>
                  cn('text-sm font-semibold', isActive ? 'text-leaf' : 'text-ink hover:text-leaf')
                }
              >
                About
              </NavLink>
            </nav>

            <SearchBox
              query={query}
              setQuery={setQuery}
              onSubmit={onSearch}
              className="ml-auto hidden min-w-0 max-w-sm flex-1 lg:block"
            />

            <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
              {user ? (
                <div ref={notifRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setNotifOpen((v) => !v)}
                    className="relative inline-flex h-9 w-9 items-center justify-center rounded-md text-forest hover:bg-canvas sm:min-h-11 sm:min-w-11"
                    aria-label="Notifications"
                  >
                    <Bell className="h-5 w-5" />
                    {unreadCount > 0 ? (
                      <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                        {unreadCount}
                      </span>
                    ) : null}
                  </button>
                  {notifOpen ? (
                    <div className="absolute right-0 top-full z-[95] mt-2 w-80 overflow-hidden rounded-2xl border border-line bg-white shadow-2xl">
                      <div className="flex items-center justify-between border-b border-line px-4 py-3">
                        <span className="text-sm font-extrabold text-forest">Notifications</span>
                        <Link
                          to="/account?tab=notifications"
                          onClick={() => setNotifOpen(false)}
                          className="text-xs font-bold text-leaf"
                        >
                          View all
                        </Link>
                      </div>
                      <div className="max-h-72 divide-y divide-line overflow-y-auto">
                        {notifications.length ? (
                          notifications.slice(0, 6).map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => openNotification(n)}
                              className={cn(
                                'block w-full px-4 py-3 text-left transition hover:bg-canvas',
                                n.status !== 'read' && 'bg-leaf/5',
                              )}
                            >
                              <p className="text-xs font-bold text-forest">{n.title}</p>
                              <p className="mt-0.5 text-xs text-ink-muted">{n.body}</p>
                            </button>
                          ))
                        ) : (
                          <p className="px-4 py-6 text-center text-xs text-ink-muted">
                            No notifications yet.
                          </p>
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <Link
                to={user ? '/account' : '/login'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-forest hover:bg-canvas sm:min-h-11 sm:min-w-11"
                aria-label={user ? 'My account' : 'Sign in'}
              >
                <User className="h-5 w-5" />
              </Link>

              <Link
                to="/wishlist"
                className="relative hidden items-center justify-center rounded-md text-forest hover:bg-canvas sm:inline-flex sm:min-h-11 sm:min-w-11"
                aria-label="Wishlist"
              >
                <Heart className="h-5 w-5" />
                {wishCount > 0 ? (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-leaf px-1 text-[10px] font-bold text-white">
                    {wishCount}
                  </span>
                ) : null}
              </Link>

              <button
                type="button"
                onClick={openCartDrawer}
                className="relative inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-canvas px-2.5 text-forest transition hover:bg-leaf/10 sm:min-h-11 sm:px-3"
                aria-label="Open cart"
              >
                <ShoppingCart className="h-5 w-5" />
                {itemCount > 0 ? (
                  <>
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[11px] font-extrabold text-forest">
                      {itemCount}
                    </span>
                    <span className="hidden text-xs font-extrabold text-forest tabular md:inline">
                      {formatInr(subtotalPaise)}
                    </span>
                  </>
                ) : null}
              </button>
            </div>
          </div>

          <SearchBox
            query={query}
            setQuery={setQuery}
            onSubmit={onSearch}
            onSelectResult={() => setMenuOpen(false)}
            className="mt-2 lg:hidden"
          />
        </div>
      </div>

      {menuOpen ? (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-ink/50 backdrop-blur-xs"
            aria-label="Close menu"
            onClick={closeMobileNav}
          />
          <div className="absolute inset-y-0 left-0 flex w-[min(92vw,23rem)] flex-col bg-canvas shadow-2xl">
            <div className="flex shrink-0 items-center justify-between bg-forest px-4 py-3.5 text-white">
              <Link to="/" onClick={closeMobileNav} className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-gold">
                  <Sprout className="h-5 w-5" />
                </span>
                <div className="leading-tight">
                  <span className="block text-sm font-extrabold tracking-wide">TAMIM SEEDS</span>
                  <span className="block text-[10px] font-medium text-white/75">
                    {config?.tagline || 'Seeds of Premium Quality'}
                  </span>
                </div>
              </Link>
              <button
                type="button"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                aria-label="Close menu"
                onClick={closeMobileNav}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex flex-1 flex-col gap-5 overflow-y-auto overscroll-contain p-4">
              <Link
                to={user ? '/account' : '/login'}
                onClick={closeMobileNav}
                className="flex items-center justify-between rounded-2xl border border-line bg-surface p-3.5 shadow-xs transition hover:border-leaf/40"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-leaf/15 text-forest">
                    <User className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-forest">
                      {user ? `Welcome, ${user.name}` : 'Sign In / Register'}
                    </p>
                    <p className="truncate text-xs text-ink-muted">
                      {user ? 'View orders, addresses & profile' : 'Track orders & save your farm cart'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted" />
              </Link>

              <div className="grid grid-cols-3 gap-2">
                <Link
                  to="/track-order"
                  onClick={closeMobileNav}
                  className="flex flex-col items-center gap-1.5 rounded-xl border border-line bg-surface p-2.5 text-center transition hover:border-leaf/40"
                >
                  <PackageSearch className="h-4 w-4 text-leaf" />
                  <span className="text-[11px] font-bold text-forest">Track Order</span>
                </Link>
                <Link
                  to="/wishlist"
                  onClick={closeMobileNav}
                  className="relative flex flex-col items-center gap-1.5 rounded-xl border border-line bg-surface p-2.5 text-center transition hover:border-leaf/40"
                >
                  <Heart className="h-4 w-4 text-leaf" />
                  <span className="text-[11px] font-bold text-forest">
                    Wishlist{wishCount > 0 ? ` (${wishCount})` : ''}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    closeMobileNav()
                    openCartDrawer()
                  }}
                  className="flex flex-col items-center gap-1.5 rounded-xl border border-line bg-surface p-2.5 text-center transition hover:border-leaf/40"
                >
                  <ShoppingCart className="h-4 w-4 text-leaf" />
                  <span className="text-[11px] font-bold text-forest">
                    Cart{itemCount > 0 ? ` (${itemCount})` : ''}
                  </span>
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-muted">
                    Shop by Category
                  </span>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 text-xs font-bold text-leaf"
                    aria-expanded={mobileCatsOpen}
                    onClick={() => setMobileCatsOpen((v) => !v)}
                  >
                    {mobileCatsOpen ? 'Hide' : 'Show'}
                    <ChevronDown
                      className={cn('h-3.5 w-3.5 transition', mobileCatsOpen && 'rotate-180')}
                    />
                  </button>
                </div>

                {mobileCatsOpen ? (
                  <div className="grid grid-cols-2 gap-2">
                    {categories.length ? (
                      categories.map((c) => (
                        <Link
                          key={c.id}
                          to={`/category/${c.slug}`}
                          onClick={closeMobileNav}
                          className="flex items-center gap-2 rounded-xl border border-line bg-surface p-2 text-left transition hover:border-leaf/40"
                        >
                          <img
                            src={c.image?.url || PLACEHOLDER_IMAGE}
                            alt={c.name}
                            className="h-8 w-8 shrink-0 rounded-lg object-cover bg-canvas"
                          />
                          <span className="line-clamp-2 text-xs font-bold leading-snug text-forest">
                            {c.name}
                          </span>
                        </Link>
                      ))
                    ) : (
                      <p className="col-span-2 rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-ink-muted">
                        {categoriesError ? 'Could not load categories' : 'Loading categories…'}
                      </p>
                    )}
                  </div>
                ) : null}

                <Link
                  to="/shop"
                  onClick={closeMobileNav}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-forest-dark"
                >
                  <ShoppingBag className="h-4 w-4 text-gold" />
                  Browse All Seeds
                </Link>
              </div>

              <div className="space-y-2">
                <p className="px-1 text-[11px] font-bold uppercase tracking-[0.14em] text-ink-muted">
                  Grower Resources
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { to: '/', label: 'Home', icon: Home },
                    { to: '/crop-guide', label: 'Crop Guides', icon: BookOpen },
                    { to: '/blog', label: 'Farming Blog', icon: Newspaper },
                    { to: '/farmer-support', label: 'Farmer Support', icon: Headphones },
                    { to: '/about', label: 'About Us', icon: Info },
                    { to: '/contact', label: 'Contact', icon: Phone },
                  ].map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={closeMobileNav}
                      className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2.5 text-xs font-bold text-forest transition hover:border-leaf/40"
                    >
                      <item.icon className="h-4 w-4 shrink-0 text-leaf" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </nav>

            <div className="shrink-0 border-t border-line bg-surface px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-bold text-forest">Agronomy Desk</p>
                  <p className="text-[11px] text-ink-muted">Free shipping above {formatInr(freeAbovePaise)}</p>
                </div>
                <a
                  href={`tel:${(config?.supportPhone || '+919876543210').replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-leaf/15 px-3 py-1.5 font-bold text-forest"
                >
                  <Phone className="h-3.5 w-3.5 text-leaf" />
                  Call Us
                </a>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  )
}
