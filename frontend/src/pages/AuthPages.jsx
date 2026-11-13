import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff, Sprout } from 'lucide-react'
import api from '@/lib/api'
import { Seo } from '@/components/Seo'
import { Button } from '@/components/ui/Button'
import { useAuthStore } from '@/stores/auth'
import { useCartStore, useUiStore, useWishlistStore } from '@/stores/cart'

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
})

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Enter a valid email address'),
  phone: z
    .string()
    .min(10, 'Enter a 10-digit mobile number')
    .optional()
    .or(z.literal('')),
  password: z.string().min(8, 'Password must be at least 8 characters'),
})

export function LoginPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const setSession = useAuthStore((s) => s.setSession)
  const replaceFromServer = useCartStore((s) => s.replaceFromServer)
  const items = useCartStore((s) => s.items)
  const syncWishlist = useWishlistStore((s) => s.syncWithServer)
  const showToast = useUiStore((s) => s.showToast)
  const [error, setError] = useState('')
  const [showPw, setShowPw] = useState(false)
  const form = useForm({ resolver: zodResolver(loginSchema) })

  async function onSubmit(values) {
    try {
      setError('')
      const { data } = await api.post('/auth/login', values)
      setSession(data.data.user, data.data.accessToken)
      if (items.length) {
        const merged = await api.post('/cart/merge', {
          items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
          couponCode: useCartStore.getState().couponCode || undefined,
        })
        replaceFromServer(merged.data.data.items, merged.data.data.couponCode)
      }
      await syncWishlist()
      showToast('Welcome back')
      navigate(params.get('next') || '/account')
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Login failed')
    }
  }

  return (
    <>
      <Seo title="Sign In" />
      <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
        <div className="rounded-2xl border border-line bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-2 text-leaf">
            <Sprout className="h-5 w-5" />
            <span className="text-xs font-bold uppercase tracking-[0.16em]">Tamim Seeds</span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold text-forest sm:text-3xl">Welcome back</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Sign in to view orders, saved farm addresses, and wishlist.
          </p>

          <form onSubmit={form.handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <label className="block text-sm">
              <span className="font-semibold text-forest">Email Address</span>
              <input
                type="email"
                autoComplete="email"
                className="mt-1 min-h-11 w-full rounded-lg border border-line px-3 text-sm"
                placeholder="you@example.com"
                {...form.register('email')}
              />
              {form.formState.errors.email ? (
                <span className="mt-1 block text-xs text-danger">
                  {form.formState.errors.email.message}
                </span>
              ) : null}
            </label>

            <label className="block text-sm">
              <span className="font-semibold text-forest">Password</span>
              <div className="relative mt-1">
                <input
                  type={showPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="min-h-11 w-full rounded-lg border border-line px-3 pr-10 text-sm"
                  placeholder="Enter password"
                  {...form.register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-ink-muted hover:text-forest"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {form.formState.errors.password ? (
                <span className="mt-1 block text-xs text-danger">
                  {form.formState.errors.password.message}
                </span>
              ) : null}
            </label>

            {error ? <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm font-medium text-danger">{error}</p> : null}

            <Button type="submit" variant="forest" className="w-full" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? 'Signing in…' : 'Sign In'}
            </Button>
          </form>

          <div className="mt-5 space-y-2 border-t border-line pt-4 text-sm text-ink-muted">
            <p>
              New to Tamim Seeds?{' '}
              <Link to="/register" className="font-bold text-leaf hover:underline">
                Create an account
              </Link>
            </p>
            <p>
              <Link to="/forgot-password" className="font-bold text-leaf hover:underline">
                Forgot your password?
              </Link>
            </p>
          </div>
        </div>
      </div>
    </>
  )
}

export function RegisterPage() {
  const navigate = useNavigate()
  const setSession = useAuthStore((s) => s.setSession)
  const replaceFromServer = useCartStore((s) => s.replaceFromServer)
  const items = useCartStore((s) => s.items)
  const couponCode = useCartStore((s) => s.couponCode)
  const syncWishlist = useWishlistStore((s) => s.syncWithServer)
  const showToast = useUiStore((s) => s.showToast)
  const [error, setError] = useState('')
  const [showPw, setShowPw] = useState(false)
  const form = useForm({ resolver: zodResolver(registerSchema) })

  async function onSubmit(values) {
    try {
      setError('')
      const payload = {
        ...values,
        phone: values.phone?.trim() ? values.phone.trim() : undefined,
      }
      const { data } = await api.post('/auth/register', payload)
      setSession(data.data.user, data.data.accessToken)
      if (items.length) {
        const merged = await api.post('/cart/merge', {
          items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
          couponCode: couponCode || undefined,
        })
        replaceFromServer(merged.data.data.items, merged.data.data.couponCode)
      }
      await syncWishlist()
      showToast('Account created')
      navigate('/account')
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Registration failed')
    }
  }

  return (
    <>
      <Seo title="Create Account" />
      <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
        <div className="rounded-2xl border border-line bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-2 text-leaf">
            <Sprout className="h-5 w-5" />
            <span className="text-xs font-bold uppercase tracking-[0.16em]">Tamim Seeds</span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold text-forest sm:text-3xl">Create account</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Save farm delivery addresses and track every seed parcel.
          </p>

          <form onSubmit={form.handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <label className="block text-sm">
              <span className="font-semibold text-forest">Full Name</span>
              <input
                autoComplete="name"
                className="mt-1 min-h-11 w-full rounded-lg border border-line px-3 text-sm"
                placeholder="Your full name"
                {...form.register('name')}
              />
              {form.formState.errors.name ? (
                <span className="mt-1 block text-xs text-danger">
                  {form.formState.errors.name.message}
                </span>
              ) : null}
            </label>

            <label className="block text-sm">
              <span className="font-semibold text-forest">Email Address</span>
              <input
                type="email"
                autoComplete="email"
                className="mt-1 min-h-11 w-full rounded-lg border border-line px-3 text-sm"
                placeholder="you@example.com"
                {...form.register('email')}
              />
              {form.formState.errors.email ? (
                <span className="mt-1 block text-xs text-danger">
                  {form.formState.errors.email.message}
                </span>
              ) : null}
            </label>

            <label className="block text-sm">
              <span className="font-semibold text-forest">Mobile Number (optional)</span>
              <input
                inputMode="tel"
                autoComplete="tel"
                className="mt-1 min-h-11 w-full rounded-lg border border-line px-3 text-sm"
                placeholder="10-digit mobile"
                {...form.register('phone')}
              />
              {form.formState.errors.phone ? (
                <span className="mt-1 block text-xs text-danger">
                  {form.formState.errors.phone.message}
                </span>
              ) : null}
            </label>

            <label className="block text-sm">
              <span className="font-semibold text-forest">Password (min 8 characters)</span>
              <div className="relative mt-1">
                <input
                  type={showPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  className="min-h-11 w-full rounded-lg border border-line px-3 pr-10 text-sm"
                  placeholder="Create password"
                  {...form.register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-ink-muted hover:text-forest"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {form.formState.errors.password ? (
                <span className="mt-1 block text-xs text-danger">
                  {form.formState.errors.password.message}
                </span>
              ) : null}
            </label>

            {error ? <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm font-medium text-danger">{error}</p> : null}

            <Button type="submit" variant="forest" className="w-full" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? 'Creating account…' : 'Create Account'}
            </Button>
          </form>

          <p className="mt-5 border-t border-line pt-4 text-sm text-ink-muted">
            Already have an account?{' '}
            <Link to="/login" className="font-bold text-leaf hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </>
  )
}

export function ForgotPasswordPage() {
  const showToast = useUiStore((s) => s.showToast)
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  return (
    <>
      <Seo title="Forgot Password" />
      <div className="mx-auto max-w-md px-4 py-14">
        <div className="rounded-2xl border border-line bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-extrabold text-forest sm:text-3xl">Reset password</h1>
          {sent ? (
            <div className="mt-5 space-y-4">
              <p className="rounded-xl bg-leaf/10 p-4 text-sm text-forest">
                If <span className="font-bold">{email}</span> is registered, we sent a password reset link. Check your inbox.
              </p>
              <Button as={Link} to="/login" variant="outline" className="w-full">
                Back to Sign In
              </Button>
            </div>
          ) : (
            <form
              className="mt-6 space-y-4"
              onSubmit={async (e) => {
                e.preventDefault()
                try {
                  setBusy(true)
                  await api.post('/auth/forgot-password', { email })
                  setSent(true)
                  showToast('Reset email sent if the account exists')
                } catch (err) {
                  showToast(err.response?.data?.error?.message || 'Could not send reset email')
                } finally {
                  setBusy(false)
                }
              }}
            >
              <label className="block text-sm">
                <span className="font-semibold text-forest">Registered Email Address</span>
                <input
                  type="email"
                  required
                  className="mt-1 min-h-11 w-full rounded-lg border border-line px-3 text-sm"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <Button type="submit" variant="forest" className="w-full" disabled={busy}>
                {busy ? 'Sending…' : 'Send Reset Link'}
              </Button>
            </form>
          )}
        </div>
      </div>
    </>
  )
}

export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const showToast = useUiStore((s) => s.showToast)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const token = params.get('token') || ''

  return (
    <>
      <Seo title="Set New Password" />
      <div className="mx-auto max-w-md px-4 py-14">
        <div className="rounded-2xl border border-line bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-extrabold text-forest sm:text-3xl">Set a new password</h1>
          <form
            className="mt-6 space-y-4"
            onSubmit={async (e) => {
              e.preventDefault()
              try {
                setError('')
                await api.post('/auth/reset-password', { token, password })
                showToast('Password updated. Please sign in.')
                navigate('/login')
              } catch (err) {
                setError(err.response?.data?.error?.message || 'Reset failed')
              }
            }}
          >
            <label className="block text-sm">
              <span className="font-semibold text-forest">New Password (min 8 characters)</span>
              <input
                type="password"
                required
                minLength={8}
                className="mt-1 min-h-11 w-full rounded-lg border border-line px-3 text-sm"
                placeholder="Choose a strong password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {error ? <p className="text-sm text-danger">{error}</p> : null}
            <Button type="submit" variant="forest" className="w-full">
              Update Password
            </Button>
          </form>
        </div>
      </div>
    </>
  )
}
