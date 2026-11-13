import { Link } from 'react-router-dom'
import { Mail, MessageCircle, Phone, ShieldCheck, Sprout, Truck } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { fetchCategories, fetchConfig } from '@/lib/catalogApi'
import { WHATSAPP_DISPLAY_NUMBER, WHATSAPP_E164 } from '@/components/WhatsAppEnquiry'
import { formatInr } from '@/lib/utils'

export function Footer() {
  const { data: config } = useQuery({ queryKey: ['config'], queryFn: fetchConfig })
  const { data: categories = [] } = useQuery({
    queryKey: ['categories-home'],
    queryFn: () => fetchCategories(true),
  })
  const freeAbovePaise = config?.shipping?.freeAbovePaise ?? 150000

  return (
    <footer className="no-print mt-auto bg-forest text-white">
      <div className="border-b border-white/10 bg-forest-dark/40">
        <div className="mx-auto grid max-w-7xl gap-4 px-4 py-6 sm:grid-cols-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-gold">
              <Truck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold">Pan-India Dispatch</p>
              <p className="text-xs text-white/75">Free delivery above {formatInr(freeAbovePaise)} · COD select PINs</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-gold">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold">Lot-Tested Seeds</p>
              <p className="text-xs text-white/75">Germination & purity verified before packing</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-gold">
              <Phone className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold">Agronomy Desk</p>
              <p className="text-xs text-white/75">{config?.supportPhone || '+91 98765 43210'}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-8 px-4 py-8 sm:gap-10 sm:px-6 sm:py-14 lg:grid-cols-5">
        <div className="col-span-2">
          <div className="flex items-center gap-2">
            <Sprout className="h-6 w-6 text-gold" />
            <span className="text-xl font-extrabold tracking-wide">TAMIM SEEDS</span>
          </div>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-white/75">
            A {config?.legalName || 'Nur International'} brand. High-germination agricultural seeds
            and farmer-first agronomy for healthier crops and higher harvests across India.
          </p>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/80 sm:mt-5 sm:flex-col sm:gap-y-1.5">
            <p className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-gold" />
              <span>{config?.supportPhone || '+91 98765 43210'}</span>
            </p>
            <p className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-gold" />
              <span>{config?.supportEmail || 'support@tamimseeds.in'}</span>
            </p>
            <a
              href={`https://wa.me/${WHATSAPP_E164}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 font-semibold text-gold hover:underline"
            >
              <MessageCircle className="h-4 w-4" />
              <span>WhatsApp: {WHATSAPP_DISPLAY_NUMBER}</span>
            </a>
          </div>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-gold">Shop</p>
          <ul className="mt-3 space-y-2 text-sm text-white/80">
            <li>
              <Link to="/shop" className="hover:text-gold">
                All seeds
              </Link>
            </li>
            {categories.slice(0, 5).map((c) => (
              <li key={c.id}>
                <Link to={`/category/${c.slug}`} className="hover:text-gold">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-gold">Farmer Hub</p>
          <ul className="mt-3 space-y-2 text-sm text-white/80">
            <li>
              <Link to="/crop-guide" className="hover:text-gold">
                Crop Guides
              </Link>
            </li>
            <li>
              <Link to="/blog" className="hover:text-gold">
                Farming Blog
              </Link>
            </li>
            <li>
              <Link to="/farmer-support" className="hover:text-gold">
                Farmer Support
              </Link>
            </li>
            <li>
              <Link to="/about" className="hover:text-gold">
                About Us
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-gold">
                Contact Us
              </Link>
            </li>
          </ul>
        </div>

        <div className="col-span-2 border-t border-white/10 pt-6 sm:col-span-1 sm:border-t-0 sm:pt-0">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-gold">Care & Policies</p>
          <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm text-white/80 sm:block sm:space-y-2">
            <li>
              <Link to="/track-order" className="hover:text-gold">
                Track Order
              </Link>
            </li>
            <li>
              <Link to="/account" className="hover:text-gold">
                My Account
              </Link>
            </li>
            <li>
              <Link to="/shipping-policy" className="hover:text-gold">
                Shipping Policy
              </Link>
            </li>
            <li>
              <Link to="/refund-policy" className="hover:text-gold">
                Returns & Refunds
              </Link>
            </li>
            <li>
              <Link to="/privacy" className="hover:text-gold">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link to="/terms" className="hover:text-gold">
                Terms of Service
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-4 text-xs text-white/65 sm:flex-row sm:px-6">
          <p>
            © {new Date().getFullYear()} {config?.legalName || 'Nur International'}. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {['UPI', 'Cards', 'NetBanking', 'Cash on Delivery'].map((m) => (
              <span
                key={m}
                className="rounded border border-white/15 bg-white/5 px-2 py-0.5 font-semibold text-white/80"
              >
                {m}
              </span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  )
}
