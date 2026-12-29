import { ArrowRight, ArrowUpRight, MessageCircle, ShoppingCart, Search, MapPin, House, Store, BookOpen, Phone } from 'lucide-react'
import { productPages, ProductLinks, Categories } from './products'

const crops = [
  ['Tomato', 'How will you use your tomatoes?', 'For salads, ask about fruit size and texture. For sauces, ask about flesh and moisture. If you grow in pots, check the mature plant size and whether it needs a stake.'],
  ['Chilli', 'Fresh green or dried red?', 'Tell us how you plan to use the chillies and how much heat you prefer. If you sell your harvest, include the pod length and colour your buyers look for.'],
  ['Okra', 'How often can you pick?', 'Think about how often you can visit the plot during harvest. Ask how quickly the pods of each variety grow and what length to pick for tender okra.'],
  ['Cucumber', 'On the ground or on a trellis?', 'Measure the space your vines can use. Tell us if your plants will grow outdoors or under cover, and ask whether the variety needs pollinating insects.'],
  ['Brinjal', 'Which shape and colour do you prefer?', 'Long, round and oval brinjals suit different dishes and markets. Describe the fruit you want and share your planting month so the team can narrow down the choices.'],
  ['Flower', 'Where will the flowers grow?', 'For a balcony, start with pot depth and hours of sunlight. For a flower bed, consider mature height and flowering time. For cut flowers, ask about stem length.'],
].map(([name, question, note]) => ({
  name, question, note, photo: '/crops/' + (name === 'Flower' ? 'marigold' : name.toLowerCase()) + '.jpg',
  url: '/shop/' + name.toLowerCase() + '/',
}))

const buyingQuestions = {
  Tomato: 'Is this a compact bush or a climbing variety? How much space should I leave between plants?',
  Chilli: 'Can I harvest this variety green as well as red? How hot is it compared with a common local chilli?',
  Okra: 'What colour and length are the pods at picking time? How many pickings should I plan for each week?',
  Cucumber: 'Is this a slicing or pickling variety? How long will the vines grow?',
  Brinjal: 'What is the typical weight of each fruit? Can I see an example of its colour and shape?',
  Flower: 'Is this an annual or a perennial? How many weeks should I allow between sowing and the first flowers?',
}

const phone = '916294478219'
const frame = 'mx-auto max-w-6xl px-5 sm:px-8'
const label = 'text-xs font-bold tracking-[0.17em] uppercase'
const title = 'font-display text-4xl leading-tight font-extrabold tracking-tight sm:text-5xl'
const button = 'inline-flex items-center justify-center gap-2 rounded-full bg-gold px-5 py-3 font-bold text-forest-dark hover:bg-gold-hover'
const link = 'inline-flex items-center gap-2 font-bold text-forest underline decoration-leaf-bright underline-offset-4'
const owner = 'Nur Hasan Mondal'
const menu = { '/': 'Home', '/shop/': 'Shop seeds', '/our-story/': 'About us', '/crop-guide/': 'Crop guides', '/farmer-support/': 'Farmer support', '/contact/': 'Contact' }

function Chat({ crop, children }) {
  const text = crop ? 'Hello Tamim Seeds, please share available ' + crop.toLowerCase() + ' varieties, pack sizes and prices.' : 'Hello Tamim Seeds, can you help me choose seeds for my farm?'
  return <a className={button} href={'https://wa.me/' + phone + '?text=' + encodeURIComponent(text)}><MessageCircle size={18}/>{children || 'Chat on WhatsApp'}</a>
}

function Navigation({ path }) {
  const tabs = [['/', 'Home', House], ['/shop/', 'Shop', Store], ['/cart/', 'Cart', ShoppingCart], ['/crop-guide/', 'Guides', BookOpen], ['/contact/', 'Contact', Phone]]
  const active = /^\/(product|category|shop)\//.test(path) ? '/shop/' : path
  return <header className="border-b border-line bg-white">
    <div className="bg-forest py-2 text-center text-sm text-white">Need help choosing seeds? <a href={'tel:+'+phone} className="font-bold text-gold">+91 6294 478 219</a></div>
    <div className={frame + ' flex flex-wrap items-center justify-between gap-y-2 py-2'}>
      <a href="/" aria-label="Tamim Seeds home"><img src="/tamim-seeds.jpg" alt="Tamim Seeds" className="h-20 w-28 object-cover sm:h-24 sm:w-32"/></a>
      <form role="search" action="/shop/#products" className="order-2 flex w-full max-w-xl items-center rounded-full border border-line bg-canvas pl-5 sm:order-none sm:w-[45%]">
        <input aria-label="Search products" type="search" name="q" placeholder="Search seeds & kits" className="min-w-0 flex-1 py-3"/>
        <button aria-label="Search" className="cursor-pointer rounded-full bg-gold p-3 text-forest"><Search size={19}/></button>
      </form>
      <a href="/cart/" className="flex items-center gap-2 rounded-full bg-forest px-4 py-2 font-bold text-white"><ShoppingCart size={19}/>Cart <span id="cart-count" className="min-w-6 rounded-full bg-gold px-1 text-center text-forest">0</span></a>
      <nav aria-label="Main" className="order-last grid w-full grid-cols-3 gap-y-2 border-t border-line py-2 text-center text-sm font-semibold sm:flex sm:justify-between lg:text-base">
        {Object.entries(menu).map(([url, name]) => <a key={url} href={url} aria-current={path === url ? 'page' : undefined} className="hover:underline aria-[current=page]:font-bold aria-[current=page]:underline decoration-leaf-bright decoration-2 underline-offset-4">{name}</a>)}
      </nav>
      <nav aria-label="Mobile" className="mobile-tabs">
        {tabs.map(([url, name, Icon]) => <a key={url} href={url} aria-current={active === url ? 'page' : undefined}>
          <Icon size={21}/>{name}{name === 'Cart' && <span id="mobile-count" hidden/>}
        </a>)}
      </nav>
      <a hidden id="cart-status" href="/cart/" role="status" className="fixed right-4 bottom-5 z-50 max-w-[90%] rounded-xl bg-forest-dark px-5 py-4 font-bold text-white shadow-xl"></a>
    </div>
  </header>
}

function Founder({ full = false }) {
  const Heading = full ? 'h1' : 'h2'
  return <section id="about-us" aria-label="About Tamim Seeds and our founder" className="bg-[#f6f1e4] text-forest">
    <div className={frame + ' grid items-center gap-8 py-10 md:grid-cols-[0.86fr_1.14fr] md:gap-14 md:py-16'}>
      <figure className="relative mx-auto w-full max-w-md">
        <img src="/owner-tamim.jpg" loading={full ? 'eager' : 'lazy'} width="1024" height="1024" className="w-full rounded-3xl" alt="Nur Hasan Mondal among flowering plants"/>
        <figcaption className="absolute bottom-4 left-4 rounded-xl bg-forest-dark/90 px-4 py-3 text-white">
          <p className="font-display font-bold">{owner}</p><p className="text-sm text-gold">Founder &amp; owner</p>
        </figcaption>
      </figure>
      <div>
        <p className={label + ' flex items-center gap-2'}><MapPin size={16}/>About us · Laskarpur</p>
        <Heading className={title + ' mt-4'}>{full ? owner : 'About Tamim Seeds'}</Heading>
        <p className="my-5 text-xl leading-relaxed">Nur Hasan Mondal founded Tamim Seeds, a brand of Nur International, with the ambition of building a name farmers would recognise in India and abroad.</p>
        {!full && <h3 className="text-2xl font-bold">Meet our founder</h3>}
        <p className="my-4 text-lg leading-relaxed">In his home village of Laskarpur, Mondal is known for his charitable work and the cricket tournaments he organises. His next goal is to bring Tamim Seeds to growers in Bangladesh.</p>
        {!full && <a className={link} href="/our-story/">Read Nur Hasan Mondal’s story <ArrowRight size={18}/></a>}
      </div>
    </div>
  </section>
}

function Story() {
  return <><Founder full/>
    <article className="mx-auto max-w-3xl space-y-5 px-5 py-14 text-xl leading-relaxed">
      <h2 className="text-3xl font-bold text-forest">At home in Laskarpur</h2>
      <p>For Nur Hasan Mondal, one of the pleasures of village life is a game of cricket. He loves to play, and he also takes on the work of organising local tournaments. Those match days give neighbours a chance to gather, cheer on their teams and enjoy the game together.</p>
      <p>His contribution to Laskarpur extends beyond the cricket ground. People in the village know him for his generosity and his willingness to help others. His philanthropic work has earned him the affection and respect of his community.</p>
      <div className="my-10 border-y border-line py-8">
        <p className={label + ' text-leaf'}>His vision for Tamim Seeds</p>
        <h2 className="mt-3 text-3xl font-bold text-forest">Looking towards Bangladesh</h2>
        <p className="mt-5">From modest beginnings in Laskarpur, Mondal founded Tamim Seeds, a brand of Nur International. His ambition is to build a seed brand that farmers recognise and ask for by name, both in India and abroad.</p>
        <p className="mt-5">His first international goal is to export Tamim Seeds to Bangladesh. For Mondal, seeing farmers in Bangladesh choose a packet bearing the Tamim Seeds name would mark a personal milestone on the journey that began in his village.</p>
      </div>
      <a href="/shop/" className={link}>Explore Tamim Seeds <ArrowRight size={18}/></a>
    </article></>
}

function Grid() {
  return <div className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-7">
    {crops.map(c => <a key={c.name} href={c.url} className="overflow-hidden rounded-2xl bg-white ring-1 ring-line hover:ring-leaf">
      <img loading="lazy" className="aspect-4/3 w-full object-cover" src={c.photo} alt=""/>
      <div className="flex items-center justify-between p-3 font-display text-sm font-bold text-forest md:p-5 md:text-xl">{c.name} seeds <ArrowUpRight size={16}/></div>
    </a>)}
  </div>
}

function GrowerPlanner() {
  return <section id="plan" className="bg-forest-dark text-white">
    <div className={frame + ' grid items-center gap-9 py-14 md:grid-cols-2'}>
      <div>
        <p className={label + ' text-gold'}>Season planning</p>
        <h2 className="mt-3 text-3xl font-bold md:text-4xl">What are you planting next?</h2>
        <p className="mt-5 max-w-md text-lg">A balcony in full sun and an open field need different seed choices. Tell us where and when you plan to sow. We’ll help you compare varieties and pack sizes on WhatsApp.</p>
        <img src="/crops/kitchen-garden-kit.jpg" loading="lazy" alt="Vegetable beds in a kitchen garden" className="mt-6 aspect-[2.5] w-full rounded-2xl object-cover"/>
      </div>
      <form id="season-plan" className="grid gap-4 rounded-3xl bg-white p-6 font-semibold text-forest md:p-8">
        <label>Growing space<select name="space" className="mt-1 w-full rounded-xl border border-line bg-canvas p-3">
          {['Open field','Kitchen garden','Balcony or terrace','Protected growing area'].map(s=><option key={s}>{s}</option>)}
        </select></label>
        <label>Crop or vegetable<input name="crop" required maxLength={70} placeholder="e.g. Chilli" className="mt-1 w-full rounded-xl border border-line bg-canvas p-3"/></label>
        <div className="grid grid-cols-2 gap-3">
          <label>District<input name="district" required maxLength={60} placeholder="Your district" className="mt-1 w-full rounded-xl border border-line bg-canvas p-3"/></label>
          <label>Sowing month<select name="month" className="mt-1 w-full rounded-xl border border-line bg-canvas p-3">
            {'Unsure January February March April May June July August September October November December'.split(' ').map(m=><option key={m}>{m}</option>)}
          </select></label>
        </div>
        <button className={button+' cursor-pointer'}><MessageCircle size={18}/>Ask about varieties</button>
        <p className="text-sm font-normal text-ink-muted">Review your message in WhatsApp before sending.</p>
      </form>
    </div>
  </section>
}

function Home() {
  return <>
    <section className="relative isolate overflow-hidden bg-forest-dark text-white">
      <img src="/demo/hero.jpg" alt="" className="absolute inset-0 -z-20 size-full object-cover"/>
      <div className="absolute inset-0 -z-10 bg-linear-to-r from-forest-dark via-forest-dark/75 to-forest-dark/20"/>
      <div className={frame + ' py-12 md:py-20'}>
        <p className={label + ' text-gold'}>Nur International</p>
        <h1 className="mt-4 max-w-2xl text-4xl leading-tight font-extrabold sm:text-6xl">Good seeds for a good harvest</h1>
        <p className="mt-4 max-w-lg text-lg">From a pot of fresh herbs to a field of maize, find seeds for the space you grow in.</p>
        <div className="mt-7 flex flex-wrap items-center gap-5">
          <a href="/shop/" className={button}>Browse seeds <ArrowRight size={18}/></a>
          <a className="font-semibold underline underline-offset-4" href="/#plan">Help me choose</a>
        </div>
      </div>
    </section>
    <div className="border-b border-line bg-white">
      <nav aria-label="Explore Tamim Seeds" className={frame+' flex flex-wrap justify-center gap-x-6 gap-y-2 py-4 text-sm font-bold text-leaf md:justify-between md:text-base'}>
        <a href="/#seeds">Featured seeds</a><a href="/#categories">Categories</a><a href="/#plan">Plan your season</a><a href="/#order-guide">How to order</a><a href="/#questions">FAQs</a><a href="/#about-us">About us</a>
      </nav>
    </div>
    <section id="seeds" className={frame + ' py-6'}><ProductLinks featured expanded/><a className={link} href="/shop/">Shop all products <ArrowRight size={18}/></a></section>
    <section id="categories" className={frame + ' py-12'}><h2 className="text-3xl font-bold text-forest">Shop by category</h2><Categories/></section>
    <GrowerPlanner/>
    <section className={frame+' py-14'}>
      <p className={label+' text-leaf'}>Crop guides</p>
      <h2 className="mt-3 text-3xl font-bold text-forest">Before you choose a variety</h2>
      <div className="my-7 grid gap-6 md:grid-cols-3">{[crops[0],crops[3],crops[2]].map(c=>
        <a key={c.name} className="group" href={c.url}>
          <img src={c.photo} loading="lazy" alt={c.name} className="aspect-[1.9] w-full rounded-2xl object-cover"/>
          <h3 className="mt-4 text-xl font-bold text-forest">{c.question}</h3>
          <p className="my-3 text-ink-muted">{c.note}</p>
          <span className={link}>{c.name} guide <ArrowRight size={16}/></span>
        </a>)}</div>
      <a href="/crop-guide/" className={link}>All crop guides <ArrowRight size={16}/></a>
    </section>
    <section id="order-guide" className="bg-[#f6f1e4]">
      <div className={frame+' py-12'}>
        <h2 className="text-3xl font-bold text-forest">How to order on WhatsApp</h2>
        <ol className="my-7 grid gap-6 md:grid-cols-3">{[
          ['Choose your packs','Select a size on each product and add it to your cart. You can mix sizes of the same seed.'],
          ['Check your cart','Set quantities and check the estimated total. Include your PIN code for a delivery quote.'],
          ['Send your order','Review the itemised message in WhatsApp and tap Send. Our team will confirm stock and the total with delivery.'],
        ].map(([step,body],i)=><li key={step} className="border-t border-forest/25 pt-4">
          <h3 className="flex items-center gap-3 text-lg font-bold text-forest"><span className="grid size-9 place-items-center rounded-full bg-gold">{i+1}</span>{step}</h3>
          <p className="mt-3">{body}</p>
        </li>)}</ol>
        <a className={link} href="/cart/">Open your cart <ShoppingCart size={18}/></a>
      </div>
    </section>
    <section id="questions" className={frame+' grid gap-7 py-14 md:grid-cols-[1fr_2fr]'}>
      <div><p className={label+' text-leaf'}>Farmer support</p><h2 className="my-4 text-3xl font-bold text-forest">Common questions</h2>
        <a href="/farmer-support/" className={link}>Visit support <ArrowRight size={16}/></a></div>
      <div>{faq.map(([q,a])=><details key={q} className="border-b border-line py-4">
        <summary className="cursor-pointer text-lg font-bold text-forest">{q}</summary><p className="mt-3">{a}</p>
      </details>)}</div>
    </section>
    <Founder/>
    <section className="bg-forest px-5 py-10 text-center text-white">
      <h2 className="text-3xl font-bold">Contact Tamim Seeds</h2>
      <p className="my-4 text-lg">Ask about your crop, bulk quantities or delivery to your area.</p>
      <div className="flex flex-wrap items-center justify-center gap-5"><Chat/><a className="font-bold underline" href="/contact/">All contact options</a></div>
    </section>
  </>
}

function Page({ heading, intro, children }) {
  return <section className={frame + ' py-12 md:py-16'}>
    <p className={label + ' text-leaf'}>Tamim Seeds</p>
    <h1 className={title + ' mt-3 text-forest'}>{heading}</h1>
    <p className="mt-4 mb-8 max-w-2xl text-xl text-ink-muted">{intro}</p>
    {children}
  </section>
}

function Crop({ crop }) {
  return <div className={frame + ' grid items-center gap-8 py-12 md:grid-cols-2'}>
    <img className="aspect-square w-full rounded-3xl object-cover" src={crop.photo} alt={crop.name}/>
    <article className="space-y-5">
      <a href="/shop/" className={link}>← All seeds</a>
      <h1 className={title + ' text-forest'}>{crop.name} seeds</h1>
      <h2 className="text-2xl font-bold">{crop.question}</h2>
      <p className="text-lg leading-relaxed">{crop.note}</p>
      <div className="rounded-xl bg-[#f6f1e4] p-5">
        <h2 className={label}>Ask before buying</h2>
        <p className="mt-2">{buyingQuestions[crop.name]}</p>
      </div>
      <p>Share your district and sowing month to check current varieties, pack sizes and prices.</p>
      <ProductLinks crop={crop.name}/>
      <Chat crop={crop.name}>Ask about {crop.name.toLowerCase()} seeds</Chat>
      <p><a href="/crop-guide/" className={link}>Compare crop guides</a></p>
    </article>
  </div>
}

function Guides() {
  return <Page heading="Crop guides" intro="Start with the questions that matter for your growing space and harvest.">
    <div className="grid gap-5 md:grid-cols-2">{crops.map(c => <article className="rounded-2xl border border-line bg-white p-6" key={c.name}>
      <div className="flex items-center gap-3"><img className="size-14 rounded-full object-cover" src={c.photo} alt=""/><h2 className="text-2xl font-bold text-forest">{c.name}</h2></div>
      <h3 className="mt-5 text-lg font-bold">{c.question}</h3><p className="my-3 text-lg">{c.note}</p>
      <a className={link} href={c.url}>View {c.name.toLowerCase()} seeds <ArrowRight size={16}/></a>
    </article>)}</div>
  </Page>
}

const faq = [
  ['Which variety should I choose?', 'Share your district, planting month, growing space and preferred crop. Mention whether the harvest is for your kitchen or a local market.'],
  ['How much seed should I buy?', 'Send the size of your plot or the number of containers you have. Ask for the seed count or weight of each available pack before choosing a quantity.'],
  ['Can I check delivery to my area?', 'Send your six-digit PIN code with the crop and quantity. Ask the team to confirm delivery options and the total cost before ordering.'],
  ['What if I have a question after sowing?', 'Keep your seed packet. Share a clear photo of the label, the sowing date and a photo of the growing area so the team can review your question.'],
]

function Support() {
  return <Page heading="Farmer support" intro="Get help choosing a pack or asking about a crop you’ve already sown.">
    <div className="mb-8 max-w-3xl">{faq.map(([q,a]) => <details key={q} className="border-t border-line py-5">
      <summary className="cursor-pointer text-xl font-bold text-forest">{q}</summary><p className="mt-3 text-lg">{a}</p>
    </details>)}</div><Chat>Ask a crop question</Chat>
  </Page>
}

function Contact() {
  return <Page heading="Contact Tamim Seeds" intro="For seed advice, prices or bulk enquiries, call us or start a conversation on WhatsApp.">
    <div className="grid gap-5 md:grid-cols-2">
      <div className="space-y-5 rounded-2xl bg-forest p-7 text-white">
        <h2 className="text-xl font-bold">Grower enquiries</h2>
        <a className="block text-2xl font-bold" href={'tel:+' + phone}>+91 6294 478 219</a>
        <p>Include your crop, district and the quantity you need. You can edit the WhatsApp message before sending it.</p><Chat/>
      </div>
      <a className="flex flex-wrap items-center gap-5 rounded-2xl bg-[#f6f1e4] p-7" href="/our-story/">
        <img className="size-28 rounded-full" src="/owner-tamim.jpg" alt={owner}/>
        <div><p className={label}>Founder &amp; owner</p><h2 className="my-3 text-xl font-bold">{owner}</h2><span className={link}>Read his story →</span></div>
      </a>
    </div>
  </Page>
}

export const pages = {
  ...productPages,
  '/': ['Seeds for Indian growers', 'Explore Tamim Seeds and meet founder Nur Hasan Mondal.', <Home/>],
  '/our-story/': [owner + ' — Founder and owner', 'Meet Nur Hasan Mondal, his community in Laskarpur, his love of cricket and his plans to export Tamim Seeds to Bangladesh.', <Story/>],
  '/shop/': ['Seed catalog', 'Explore vegetable, fruit, herb, flower and field seeds and garden kits.', <Page heading="Shop seeds" intro="Add products to your cart and request current prices and delivery details on WhatsApp."><Categories/><ProductLinks searchable/><h2 className="mt-14 text-3xl font-bold text-forest">Crop selection guides</h2><Grid/></Page>],
  '/crop-guide/': ['Crop guides', 'Compare six crops for your garden or farm.', <Guides/>],
  '/farmer-support/': ['Farmer support', 'Get help with varieties, pack sizes and sowing questions.', <Support/>],
  '/contact/': ['Contact us', 'Call Tamim Seeds or ask about seeds on WhatsApp.', <Contact/>],
  ...Object.fromEntries(crops.map(c => [c.url, [c.name + ' seeds', c.question + ' Ask about pack sizes and availability.', <Crop crop={c}/>]])),
}

export function render(path) {
  return <><Navigation path={path}/><main>{pages[path][2]}</main>
    <footer id="contact" className="bg-forest-dark px-5 py-12 text-center text-white">
      <a href="/" className="mx-auto mb-6 block w-40"><img src="/tamim-seeds.jpg" alt="Tamim Seeds, a product of Nur International. Sowing a better tomorrow." className="h-36 w-40 rounded-2xl object-cover"/></a>
      <a href="/our-story/" className="font-display text-xl font-bold text-gold">About Tamim Seeds</a>
      <div className="mx-auto my-7 flex max-w-3xl flex-wrap justify-center gap-5">{Object.entries(menu).map(([url,name]) => <a key={url} href={url} className="hover:underline">{name}</a>)}</div>
      <a className="block text-lg font-bold" href={'tel:+' + phone}>+91 6294 478 219</a>
      <p className="my-4"><a href="/packets/">Packet collection</a> · <a href="/photo-credits/">Photo credits</a></p>
      <small>© {new Date().getFullYear()} Tamim Seeds · Nur International</small>
    </footer></>
}
