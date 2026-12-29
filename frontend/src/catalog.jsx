import { createRoot } from 'react-dom/client'
import { ArrowDown, ArrowUpRight, MessageCircle, Sprout } from 'lucide-react'
import './index.css'

const phone = '916294478219'
const crops = ['Tomato', 'Chilli', 'Okra', 'Cucumber', 'Brinjal', 'Flower']

function enquire(crop) {
  const message = crop
    ? `Hello Tamim Seeds, which ${crop.toLowerCase()} seed varieties and pack sizes are available? Please share prices.`
    : 'Hello Tamim Seeds, can you help me choose seeds for my farm?'
  return 'https://wa.me/' + phone + '?text=' + encodeURIComponent(message)
}

function Catalog() {
  return <>
    <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
      <a href="/" className="flex items-center gap-2 font-display text-lg font-extrabold text-forest sm:text-2xl">
        <Sprout size={30} /> Tamim Seeds
      </a>
      <a href="#contact" className="rounded-full border border-forest px-5 py-2 font-semibold text-forest">Contact us</a>
    </header>
    <main>
      <section className="relative isolate overflow-hidden bg-forest-dark text-white">
        <img src="/demo/hero.jpg" alt="" className="absolute inset-0 -z-20 size-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-forest-dark via-forest-dark/75 to-forest-dark/20" />
        <div className="mx-auto max-w-6xl px-5 py-20 md:py-32">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-gold">Nur International</p>
          <h1 className="mt-5 max-w-2xl text-5xl leading-tight font-extrabold text-white md:text-7xl">Good seeds for a good harvest</h1>
          <p className="mt-5 max-w-md text-xl">Explore our crops and ask us about varieties, pack sizes and current prices.</p>
          <a href="#seeds" className="mt-8 inline-flex items-center gap-3 rounded-full bg-gold px-6 py-3 font-bold text-forest-dark">Browse seeds <ArrowDown size={18} /></a>
        </div>
      </section>
      <section id="seeds" className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-3xl font-extrabold text-forest md:text-4xl">Choose a crop</h2>
        <p className="mt-2 text-lg text-ink-muted">Select a crop to ask about availability on WhatsApp.</p>
        <div className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-7">
          {crops.map(crop => <a key={crop} href={enquire(crop)} className="group overflow-hidden rounded-2xl bg-white ring-1 ring-line hover:ring-leaf">
            <img loading="lazy" className="aspect-4/3 w-full object-cover" src={'/demo/' + crop.toLowerCase() + '.jpg'} alt="" />
            <div className="flex items-center justify-between gap-1 p-3 font-display font-bold text-forest md:p-5 md:text-xl">
              {crop} seeds <ArrowUpRight className="shrink-0" size={18} />
            </div>
          </a>)}
        </div>
      </section>
    </main>
    <footer id="contact" className="bg-forest px-5 py-14 text-center text-white">
      <h2 className="text-3xl font-bold text-white">Talk to Tamim Seeds</h2>
      <div className="my-6 flex flex-wrap items-center justify-center gap-6">
        <a className="inline-flex items-center gap-2 rounded-full bg-gold px-5 py-3 font-bold text-forest-dark" href={enquire()}><MessageCircle size={20} /> Chat on WhatsApp</a>
        <a className="text-lg underline underline-offset-4" href={'tel:+' + phone}>+91 6294 478 219</a>
      </div>
      <small>© {new Date().getFullYear()} Tamim Seeds · Nur International</small>
    </footer>
  </>
}

createRoot(document.getElementById('root')).render(<Catalog />)
