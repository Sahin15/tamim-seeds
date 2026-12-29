import { ArrowRight, MessageCircle, Phone, ShoppingBag, Tractor, Store, Sprout } from 'lucide-react'

const buyers = [
  ['Field growers','Plan a field purchase','Compare seed for your acreage and sowing window. Ask about larger packs and delivery before you book labour.','/category/field/','Shop field crops','mustard',Tractor],
  ['Home gardeners','Grow in a smaller space','Start with your balcony, terrace or kitchen garden. Check how many containers you can fill before choosing a kit.','/category/kits/','Explore garden kits','kitchen-garden-kit',Sprout],
  ['Retailers and dealers','Build a mixed order','List the crops your customers ask for, pack sizes and expected volumes. Request current trade pricing and dispatch details.','/bulk-orders/','Request a quote','maize',Store],
]

export function StoreHero() {
  return <>
    <section className="market-hero">
      <img src="/demo/field.jpg" className="hero-land" alt="" fetchpriority="high"/>
      <div className="market-width hero-inner">
        <div className="hero-copy">
          <p className="market-kicker">Tamim Seeds · Nur International</p>
          <h1>Good seeds for<br/>a <em>good harvest.</em></h1>
          <p>Find vegetable, flower and field seeds for your next sowing. Compare pack sizes or ask us for a bulk quote.</p>
          <div className="market-actions">
            <a className="market-primary" href="/shop/">Shop seeds <ArrowRight size={19}/></a>
            <a href="/bulk-orders/" className="market-secondary">Bulk enquiries</a>
          </div>
        </div>
        <a className="hero-packets" href="/packets/" aria-label="Explore the Tamim Seeds packet collection">
          {['maize','tomato','marigold'].map(s=><img key={s} src={'/packets/'+s+'.svg'} alt="" width="600" height="900"/>)}
        </a>
      </div>
    </section>
    <nav className="service-strip" aria-label="Buying tools">
      <div className="market-width">
        <a href="/#compare"><ShoppingBag/>Compare prices</a>
        <a href="/#plan"><Sprout/>Plan your season</a>
        <a href="/#order-guide"><MessageCircle/>How to order</a>
        <a href="/#about-us"><Store/>About us</a>
      </div>
    </nav>
  </>
}

export function Buyers() {
  return <section className="market-width buyer-section">
    <p className="market-kicker">Buying for a farm, home or shop?</p>
    <h2>Start with what you grow</h2>
    <div className="buyer-grid">{buyers.map(([tag,title,text,url,action,photo,Icon])=>
      <a href={url} key={tag}>
        <img loading="lazy" src={'/crops/'+photo+'.jpg'} alt=""/>
        <div>
          <span><Icon size={18}/>{tag}</span>
          <h3>{title}</h3><p>{text}</p>
          <strong>{action} <ArrowRight size={17}/></strong>
        </div>
      </a>)}</div>
  </section>
}

export function Compare() {
  return <section id="compare" className="compare-section">
    <div className="market-width compare-layout">
      <div><p className="market-kicker">Pack price calculator</p>
        <h2>How much will your packs cost?</h2>
        <p>Pick a product and enter the number of packs. Compare the estimated cost for each size, then add the size you want to your cart.</p>
        <p className="small-print">These estimates exclude delivery. We’ll confirm availability and the final amount on WhatsApp.</p>
        <a href="/cart/" className="more-link">View cart <ArrowRight size={17}/></a>
      </div>
      <div className="compare-box">
        <div className="compare-inputs">
          <label>Product<select id="compare-product"><option>Loading…</option></select></label>
          <label>Packs<input type="number" inputMode="numeric" min="1" max="999" defaultValue="1" id="compare-count"/></label>
        </div>
        <div id="compare-lines" aria-live="polite"/>
      </div>
    </div>
  </section>
}

export function TradeBanner() {
  return <section className="trade-banner">
    <img loading="lazy" src="/demo/promo.jpg" alt=""/>
    <div className="market-width"><div>
      <p className="market-kicker">Wholesale enquiries</p>
      <h2>Ordering for a farm or seed shop?</h2>
      <p>Send us a list of crops, quantities and your delivery PIN code in one message. Ask about pack options, availability and freight before you commit.</p>
      <div className="market-actions"><a href="/bulk-orders/" className="market-primary">Request a bulk quote <ArrowRight size={18}/></a>
        <a href="tel:+916294478219"><Phone size={17}/> Call the team</a></div>
    </div></div>
  </section>
}

export function BulkOrders() {
  return <section className="market-width bulk-layout">
    <div><p className="market-kicker">Farm and trade orders</p>
      <h1>Request a bulk quote</h1>
      <p>Planning a season’s purchase or restocking your store? Tell us which seeds you need and when you need them.</p>
      <img src="/demo/promo.jpg" alt="Fresh vegetables at market" className="my-6 aspect-[2] w-full rounded-2xl object-cover"/>
      <h2 className="text-xl font-bold">What to confirm before ordering</h2>
      <ul className="my-4 list-disc space-y-2 pl-5">
        <li>Variety, pack size and quantity available for each crop</li>
        <li>Price per pack, freight and final payable amount</li>
        <li>Dispatch date and expected delivery to your PIN code</li>
      </ul>
      <a className="more-link" href="tel:+916294478219">Call +91 6294 478 219</a>
    </div>
    <form id="bulk-form" className="compare-box">
      <label>Buying for<select name="buyer"><option>Farm</option><option>Retail shop</option><option>Distributor</option><option>Grower group</option><option>Other</option></select></label>
      <label>Name or business<input name="customer" required maxLength={80} autoComplete="organization"/></label>
      <label>Crops, pack sizes and quantities<textarea name="order" required rows={4} maxLength={800} placeholder={'Example: Tomato, 50 g, 12 packs\nCoriander, 250 g, 8 packs'}/></label>
      <label>Delivery PIN code<input name="pin" inputMode="numeric" required maxLength={6} pattern="[0-9]{6}" placeholder="6 digits"/></label>
      <label>When do you need the seeds?<input name="timing" required maxLength={60} placeholder="e.g. First week of February"/></label>
      <button className="market-primary"><MessageCircle size={19}/>Prepare WhatsApp enquiry</button>
      <p className="small-print">You can review the draft before you send it. This requests a quote and does not place an order.</p>
    </form>
  </section>
}

export function StoreFooter() {
  const columns = [
    ['Shop',[['All seeds','/shop/'],['Vegetables','/category/vegetables/'],['Herbs and greens','/category/herbs/'],['Field crops','/category/field/'],['Garden kits','/category/kits/']]],
    ['Buying help',[['Bulk orders','/bulk-orders/'],['Compare prices','/#compare'],['Crop guides','/crop-guide/'],['Farmer support','/farmer-support/'],['Your cart','/cart/']]],
    ['Tamim Seeds',[['About us','/our-story/'],['Contact us','/contact/'],['Packet collection','/packets/'],['Photo credits','/photo-credits/']]],
  ]
  return <footer id="contact" className="market-footer">
    <div className="market-width">
      <div className="footer-links"><div><a href="/"><img src="/tamim-seeds.jpg" alt="Tamim Seeds, a product of Nur International"/></a>
        <a href="tel:+916294478219">+91 6294 478 219</a><a href="https://wa.me/916294478219">Chat on WhatsApp ↗</a></div>
        {columns.map(([heading,links])=><div key={heading}><h2>{heading}</h2>{links.map(([name,url])=><a key={url} href={url}>{name}</a>)}</div>)}
      </div>
      <p>© {new Date().getFullYear()} Tamim Seeds · Nur International</p>
    </div>
  </footer>
}
