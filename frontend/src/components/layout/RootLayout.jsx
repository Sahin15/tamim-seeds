import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2 } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { MiniCartDrawer } from '@/components/layout/MiniCartDrawer'
import api from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { useCartStore, useUiStore, useWishlistStore } from '@/stores/cart'

export function RootLayout() {
  const { pathname } = useLocation()
  const toast = useUiStore((s) => s.toast)
  const token = useAuthStore((s) => s.accessToken)
  const applyServerCart = useCartStore((s) => s.applyServerCart)
  const syncWishlist = useWishlistStore((s) => s.syncWithServer)

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])

  useEffect(() => {
    if (!token) return undefined
    api
      .get('/cart')
      .then((res) => applyServerCart(res.data.data))
      .catch(() => {})
    syncWishlist()
    return undefined
  }, [token, applyServerCart, syncWishlist])

  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <MiniCartDrawer />
      <AnimatePresence>
        {toast ? (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="no-print fixed bottom-5 left-1/2 z-[80] flex -translate-x-1/2 items-center gap-2 rounded-full bg-forest px-4 py-2.5 text-sm font-semibold text-white shadow-xl"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-gold" />
            <span>{toast.message}</span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
