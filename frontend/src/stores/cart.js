import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import api from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

function mapServerItems(items = []) {
  return items.map((i) => ({
    variantId: i.variantId,
    productId: i.productId,
    name: i.name,
    slug: i.slug,
    packLabel: i.packLabel,
    imageUrl: i.imageUrl,
    pricePaise: i.pricePaise,
    compareAtPaise: i.compareAtPaise,
    minOrderQty: i.minOrderQty || 1,
    quantity: i.quantity,
  }))
}

function isAuthed() {
  return Boolean(useAuthStore.getState().accessToken)
}

export const useCartStore = create(
  persist(
    (set, get) => ({
      items: [],
      couponCode: null,
      setCouponCode: (code) => set({ couponCode: code ? String(code).toUpperCase() : null }),
      clearCoupon: () => set({ couponCode: null }),
      replaceFromServer: (items, couponCode) =>
        set({
          items: mapServerItems(items),
          couponCode: couponCode === undefined ? get().couponCode : couponCode,
        }),
      applyServerCart: (data) =>
        set({
          items: mapServerItems(data.items),
          couponCode: data.couponCode || data.pricing?.couponCode || null,
        }),
      addItem: async (variant, product, quantity = 1) => {
        const qty = Math.max(quantity, variant.minOrderQty || 1)
        if (isAuthed()) {
          const { data } = await api.post('/cart/items', {
            variantId: variant.id,
            quantity: qty,
          })
          get().applyServerCart(data.data)
          return
        }
        const items = [...get().items]
        const index = items.findIndex((item) => item.variantId === variant.id)
        if (index >= 0) {
          items[index] = { ...items[index], quantity: items[index].quantity + qty }
        } else {
          items.push({
            variantId: variant.id,
            productId: product.id,
            name: product.name,
            slug: product.slug,
            packLabel: variant.packLabel,
            imageUrl: product.images?.[0]?.url || product.primaryImage?.url || '',
            pricePaise: variant.pricePaise,
            compareAtPaise: variant.compareAtPaise || null,
            minOrderQty: variant.minOrderQty || 1,
            quantity: qty,
          })
        }
        set({ items })
      },
      setQuantity: async (variantId, quantity) => {
        if (isAuthed()) {
          if (quantity <= 0) {
            const { data } = await api.delete(`/cart/items/${variantId}`)
            get().applyServerCart(data.data)
            return
          }
          const { data } = await api.patch(`/cart/items/${variantId}`, { quantity })
          get().applyServerCart(data.data)
          return
        }
        set({
          items: get()
            .items.map((item) =>
              item.variantId === variantId
                ? { ...item, quantity: Math.max(quantity, item.minOrderQty || 1) }
                : item,
            )
            .filter((item) => item.quantity > 0),
        })
      },
      removeItem: async (variantId) => {
        if (isAuthed()) {
          const { data } = await api.delete(`/cart/items/${variantId}`)
          get().applyServerCart(data.data)
          return
        }
        set({ items: get().items.filter((item) => item.variantId !== variantId) })
      },
      clear: () => set({ items: [], couponCode: null }),
      itemCount: () => get().items.reduce((sum, item) => sum + item.quantity, 0),
      subtotalPaise: () =>
        get().items.reduce((sum, item) => sum + item.pricePaise * item.quantity, 0),
    }),
    {
      name: 'tamim-guest-cart',
      partialize: (s) => ({ items: s.items, couponCode: s.couponCode }),
    },
  ),
)

export const useWishlistStore = create(
  persist(
    (set, get) => ({
      ids: [],
      toggle: (productId) => {
        if (!productId) return
        const exists = get().ids.includes(productId)
        const ids = exists
          ? get().ids.filter((id) => id !== productId)
          : [...get().ids, productId]
        set({ ids })
        if (isAuthed()) {
          const req = exists
            ? api.delete(`/wishlist/${productId}`)
            : api.post('/wishlist', { productId })
          req.catch(() => {})
        }
      },
      syncWithServer: async () => {
        if (!isAuthed()) return
        try {
          const localIds = get().ids
          const { data } = await api.get('/wishlist')
          const serverIds = (data.data || []).map((p) => p.id)
          const missingOnServer = localIds.filter((id) => !serverIds.includes(id))
          if (missingOnServer.length) {
            await Promise.allSettled(
              missingOnServer.map((productId) => api.post('/wishlist', { productId })),
            )
          }
          const merged = [...new Set([...serverIds, ...localIds])]
          set({ ids: merged })
        } catch {}
      },
      has: (productId) => get().ids.includes(productId),
      setIds: (ids) => set({ ids }),
    }),
    { name: 'tamim-wishlist', partialize: (s) => ({ ids: s.ids }) },
  ),
)

export const useRecentlyViewedStore = create(
  persist(
    (set, get) => ({
      items: [],
      record: (product) => {
        if (!product?.id || !product?.slug) return
        const snapshot = {
          id: product.id,
          slug: product.slug,
          name: product.name,
          cropType: product.cropType,
          attributeLine: product.attributeLine,
          shortDescription: product.shortDescription,
          primaryImage: product.primaryImage || product.images?.[0] || null,
          images: product.images,
          badges: product.badges || [],
          averageRating: product.averageRating || 0,
          reviewCount: product.reviewCount || 0,
          priceFromPaise: product.priceFromPaise,
          compareAtPaise: product.compareAtPaise,
          inStock: product.inStock,
          defaultVariant: product.defaultVariant,
          variants: product.variants || [],
        }
        const next = [snapshot, ...get().items.filter((i) => i.id !== product.id)].slice(0, 6)
        set({ items: next })
      },
    }),
    { name: 'tamim-recently-viewed', partialize: (s) => ({ items: s.items }) },
  ),
)

let toastTimer = null

export const useUiStore = create((set) => ({
  toast: null,
  cartDrawerOpen: false,
  openCartDrawer: () => set({ cartDrawerOpen: true }),
  closeCartDrawer: () => set({ cartDrawerOpen: false }),
  showToast: (message) => {
    if (toastTimer) window.clearTimeout(toastTimer)
    set({ toast: { message, id: Date.now() } })
    toastTimer = window.setTimeout(() => set({ toast: null }), 2600)
  },
}))
