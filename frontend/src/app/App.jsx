import { lazy, Suspense } from 'react'
import { Routes, Route, Link } from 'react-router-dom'
import { RootLayout } from '@/components/layout/RootLayout'
import { HomePage } from '@/pages/HomePage'
import { CampaignLandingPage } from '@/pages/CampaignLandingPage'
import { ShopPage, CategoryPage, SearchPage } from '@/pages/ShopPage'
import { ProductPage } from '@/pages/ProductPage'
import { CartPage } from '@/pages/CartPage'
import {
  CheckoutPage,
  CheckoutSuccessPage,
  AccountPage,
  OrderDetailPage,
  AddressesPage,
} from '@/pages/AccountPages'
import { LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordPage } from '@/pages/AuthPages'
import {
  TrackOrderPage,
  WishlistPage,
  AboutPage,
  FarmerSupportPage,
  ContactPage,
  BlogListPage,
  BlogPostPage,
  CropGuideListPage,
  CropGuidePage,
  PrivacyPage,
  TermsPage,
  ShippingPolicyPage,
  RefundPolicyPage,
} from '@/pages/ContentPages'

const AdminApp = lazy(() => import('@/admin/AdminApp'))

export default function App() {
  return (
    <Routes>
      <Route
        path="admin/*"
        element={
          <Suspense
            fallback={
              <div className="flex min-h-dvh items-center justify-center p-6 font-semibold text-forest">
                Loading admin…
              </div>
            }
          >
            <AdminApp />
          </Suspense>
        }
      />
      <Route path="lp" element={<CampaignLandingPage />} />
      <Route path="campaign" element={<CampaignLandingPage />} />
      <Route element={<RootLayout />}>
        <Route index element={<HomePage />} />
        <Route path="shop" element={<ShopPage />} />
        <Route path="category/:slug" element={<CategoryPage />} />
        <Route path="product/:slug" element={<ProductPage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="checkout" element={<CheckoutPage />} />
        <Route path="checkout/success" element={<CheckoutSuccessPage />} />
        <Route path="wishlist" element={<WishlistPage />} />
        <Route path="track-order" element={<TrackOrderPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route path="account" element={<AccountPage />} />
        <Route path="account/orders/:id" element={<OrderDetailPage />} />
        <Route path="account/addresses" element={<AddressesPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="farmer-support" element={<FarmerSupportPage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="blog" element={<BlogListPage />} />
        <Route path="blog/:slug" element={<BlogPostPage />} />
        <Route path="crop-guide" element={<CropGuideListPage />} />
        <Route path="crop-guide/:slug" element={<CropGuidePage />} />
        <Route path="privacy" element={<PrivacyPage />} />
        <Route path="terms" element={<TermsPage />} />
        <Route path="shipping-policy" element={<ShippingPolicyPage />} />
        <Route path="refund-policy" element={<RefundPolicyPage />} />
        <Route
          path="*"
          element={
            <div className="mx-auto max-w-xl px-4 py-20 text-center">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-leaf">404</p>
              <h1 className="mt-2 text-3xl font-extrabold text-forest">Page not found</h1>
              <p className="mt-2 text-sm text-ink-muted">
                The page you are looking for might have moved or does not exist.
              </p>
              <Link
                to="/shop"
                className="mt-6 inline-flex min-h-11 items-center rounded-md bg-forest px-5 text-sm font-semibold text-white hover:bg-forest-dark"
              >
                Browse All Seeds
              </Link>
            </div>
          }
        />
      </Route>
    </Routes>
  )
}
