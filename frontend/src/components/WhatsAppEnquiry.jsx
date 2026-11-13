import { useState } from 'react'
import { CheckCircle2, MessageCircle, Send } from 'lucide-react'
import { useUiStore } from '@/stores/cart'
import { cn } from '@/lib/utils'

export const WHATSAPP_DISPLAY_NUMBER = '+91 6294 478 219'
export const WHATSAPP_E164 = '916294478219'

const TOPICS = [
  'Seed Advice',
  'Bulk Order',
  'Sowing Help',
  'Order Support',
]

export function buildWhatsAppUrl({ name, phone, topic, crop, message }) {
  const lines = [
    '*New Enquiry — Tamim Seeds*',
    name ? `*Name:* ${name.trim()}` : null,
    phone ? `*Phone:* ${phone.trim()}` : null,
    topic ? `*Topic:* ${topic}` : null,
    crop ? `*Crop / Qty:* ${crop.trim()}` : null,
    message ? `*Message:* ${message.trim()}` : null,
  ].filter(Boolean)

  return `https://wa.me/${WHATSAPP_E164}?text=${encodeURIComponent(lines.join('\n'))}`
}

export function WhatsAppEnquirySection() {
  const showToast = useUiStore((s) => s.showToast)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [topic, setTopic] = useState(TOPICS[0])
  const [crop, setCrop] = useState('')
  const [message, setMessage] = useState('')
  const [submittedUrl, setSubmittedUrl] = useState('')

  function handleSubmit(e) {
    e.preventDefault()
    if (!name.trim() || !message.trim()) {
      showToast('Please enter your name and enquiry message')
      return
    }
    const url = buildWhatsAppUrl({ name, phone, topic, crop, message })
    setSubmittedUrl(url)
    window.open(url, '_blank', 'noopener,noreferrer')
    showToast('Opening WhatsApp chat with Tamim Seeds')
  }

  return (
    <section
      id="whatsapp-enquiry"
      className="border-t border-line bg-canvas py-10 sm:py-14"
    >
      <div className="mx-auto max-w-2xl px-4 sm:px-6">
        <div className="mb-6 text-center">
          <h2 className="text-2xl font-extrabold text-forest sm:text-3xl">
            Enquire Now
          </h2>
          <p className="mt-1.5 text-sm text-ink-muted">
            Get quick answers on seed selection, crop advice, or bulk orders on WhatsApp.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-line bg-surface p-5 text-ink shadow-sm sm:p-7"
        >
          <div className="space-y-4">
            <div className="flex flex-wrap justify-center gap-1.5 sm:justify-start">
              {TOPICS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTopic(t)}
                  className={cn(
                    'rounded-full px-3 py-1.5 text-xs font-bold transition',
                    topic === t
                      ? 'bg-forest text-white shadow-xs'
                      : 'border border-line bg-canvas text-ink hover:border-leaf/40',
                  )}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="font-semibold text-forest">Your Name *</span>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-lg border border-line bg-canvas px-3 text-sm transition focus:border-leaf focus:bg-white focus:outline-none"
                />
              </label>
              <label className="block text-sm">
                <span className="font-semibold text-forest">Mobile Number</span>
                <input
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-lg border border-line bg-canvas px-3 text-sm transition focus:border-leaf focus:bg-white focus:outline-none"
                />
              </label>
            </div>

            <label className="block text-sm">
              <span className="font-semibold text-forest">Crop / Seed Variety & Quantity (optional)</span>
              <input
                value={crop}
                onChange={(e) => setCrop(e.target.value)}
                className="mt-1 min-h-11 w-full rounded-lg border border-line bg-canvas px-3 text-sm transition focus:border-leaf focus:bg-white focus:outline-none"
              />
            </label>

            <label className="block text-sm">
              <span className="font-semibold text-forest">Your Message *</span>
              <textarea
                required
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="mt-1 w-full rounded-lg border border-line bg-canvas p-3 text-sm transition focus:border-leaf focus:bg-white focus:outline-none"
              />
            </label>

            <button
              type="submit"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-forest px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-forest-dark"
            >
              <Send className="h-4 w-4 text-gold" />
              Send Enquiry on WhatsApp
            </button>

            {submittedUrl ? (
              <p className="flex flex-wrap items-center justify-center gap-1.5 rounded-lg bg-canvas px-3 py-2 text-xs text-ink-muted">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#1F9D55]" />
                <span>WhatsApp didn’t open automatically?</span>
                <a
                  href={submittedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-forest underline"
                >
                  Tap here to open chat
                </a>
              </p>
            ) : null}
          </div>
        </form>
      </div>
    </section>
  )
}

