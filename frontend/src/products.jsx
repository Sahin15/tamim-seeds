import { ArrowRight, MessageCircle, ShoppingCart } from 'lucide-react'
import credits from './photo-credits.json'
import prices from './prices.json'
import { growing } from './growing'
import { CalendarDays, Sprout, ShoppingBasket } from 'lucide-react'

const money = paise => '₹' + (paise / 100).toLocaleString('en-IN')
export function options(slug) {
  const packs = [...prices[slug]]
  if (packs.length === 1) packs.push({ label: '2 × ' + packs[0].label, paise: packs[0].paise * 2 })
  return packs.map((pack, index) => ({
    ...pack,
    // Keep the original key for existing single-product carts.
    id: index ? slug + ':' + pack.label.replaceAll(' ', '').replace('×','x') : slug,
  }))
}

const covers = ['tomato','sweet-basil','watermelon','marigold','maize','kitchen-garden-kit']

const groups = {
  vegetables: ['Vegetables', 'Compare fruit shape, colour and harvest habits for your kitchen or local market.'],
  herbs: ['Herbs and greens', 'Choose between fresh leaves, aromatic herbs and crops grown for their seeds.'],
  fruits: ['Melons', 'Compare the space your vines need and the fruit size you prefer.'],
  flowers: ['Flowers', 'Find flowers for beds, containers or cutting.'],
  field: ['Field crops', 'Plan a field enquiry around your acreage, sowing window and intended harvest.'],
  kits: ['Garden kits', 'Compare mixed seed kits for kitchen gardens and balconies.'],
}

export const products = [
  ['vegetables','Tomato','Fresh salads or cooking','For a small patio, ask about compact plants. For a field, compare fruit firmness and how well the harvest travels.','Do you prefer small salad tomatoes or larger fruit for slicing?','Tomato'],
  ['vegetables','Chilli','Green pods or dried spice','Choose a heat level and decide whether to pick the pods green or let them ripen for drying.','What pod length and heat level do you prefer?','Chilli'],
  ['vegetables','Okra','Tender green pods','Picking frequency matters for okra. Compare how quickly pods reach your preferred length between visits to the plot.','How often can you harvest your crop?','Okra'],
  ['vegetables','Cucumber','Slicing or pickling','Short pickling cucumbers and long slicing types suit different kitchens. Share whether your vines will grow under cover or outside.','Will you use a trellis or let the vines spread?','Cucumber'],
  ['vegetables','Brinjal','Round, oval or long fruit','Shape, skin colour and fruit weight can vary considerably. A photo of the type you prefer can help the team identify a suitable option.','Which fruit shape sells well in your area?','Brinjal'],
  ['vegetables','Bottle gourd','Climbing vines','Long gourds need room to hang. Compare mature fruit length with the height and strength of your support.','How tall is your growing frame?'],
  ['herbs','Coriander','Fresh leaves or seed','For repeated leaf picking, ask about varieties that take longer to flower. For spice production, ask about seed harvest instead.','Do you want leafy bunches or dry coriander seeds?'],
  ['herbs','Palak','Spinach for fresh cooking','Small leaves and full bunches call for different harvest plans. Tell the team the bed size and how you want to pick the leaves.','Are you growing baby leaves or full bunches?'],
  ['herbs','Sweet basil','Aromatic culinary leaves','Compare the leaf shape and aroma you like. For a windowsill or balcony, include the pot size and hours of direct sun.','Do you want a compact plant or a large leaf type?'],
  ['herbs','Fenugreek','Fresh methi or dried leaves','Fresh greens, dried leaves and spice seeds are different harvest goals. Specify your intended use when comparing packs.','Which part of the plant will you harvest?'],
  ['fruits','Watermelon','Fruit for sharing or market','Compare smaller household portions with larger market fruit. Include your available vine space and the harvest month you have in mind.','What fruit weight are you looking for?'],
  ['fruits','Muskmelon','Aromatic dessert fruit','Compare flesh colour, rind texture and size. If the melons will travel to a market, mention the time between picking and sale.','Do you prefer orange or green flesh?'],
  ['flowers','Marigold','Borders or loose flowers','A compact border and a crop for garlands call for different plant heights and flower sizes. Mention your preferred colour mix.','Are you planting for display or picking flowers?','Flower'],
  ['flowers','Sunflower','Garden displays or cut stems','Short types suit containers, while tall stems can form a backdrop in a garden. Ask about branching if you want several blooms per plant.','How tall can your flowers grow?','Flower'],
  ['field','Mustard','Oilseed or leafy harvest','Tell the team whether you plan to harvest leaves or mature seed. For field planting, share your district, acreage and irrigation access.','What is your intended harvest and sowing month?'],
  ['field','Maize','Grain, fodder or fresh cobs','The intended use determines which maize types to compare. Include your growing season and the crop that will follow maize in the field.','Do you need grain, fodder or fresh cobs?'],
  ['kits','Kitchen garden kit','A mixed vegetable garden','List the vegetables your household uses most. Ask for the current seed list, packet weights and which crops suit the same planting window.','How many beds or pots will you plant?'],
  ['kits','Herb and salad balcony kit','Small spaces and containers','Note how many hours of sunlight your balcony receives and the depth of the pots. Ask which herbs and salad leaves are included.','How much sun reaches your balcony?'],
].map(([group, name, use, description, question, guide]) => ({
  group, name, use, description, question, guide, slug: name.toLowerCase().replaceAll(' ', '-'),
  title: name + (group === 'kits' ? '' : ' seeds'),
  url: '/product/' + name.toLowerCase().replaceAll(' ', '-') + '/',
}))

const wrap = 'mx-auto max-w-6xl px-5 py-12 sm:px-8'
const heading = 'text-3xl font-extrabold text-forest'
const category = key => '/category/' + key + '/'

export function defaults(slug) {
  const [season, harvest, method, sow, care, pick, links] = growing[slug]
  return {guide:{season, harvest, method, sow, care, pick}, related:links.split(' ')}
}

export function Categories() {
  return <div className="my-8 grid grid-cols-2 gap-3 md:grid-cols-3">
    {Object.entries(groups).map(([key,[name]],index) =>
      <a key={key} href={category(key)} className="relative isolate flex min-h-32 items-end justify-between overflow-hidden rounded-2xl bg-forest p-4 font-display font-bold text-white md:min-h-44 md:text-xl">
        <img src={'/crops/'+covers[index]+'.jpg'} alt="" className="absolute inset-0 -z-20 size-full object-cover"/>
        <span className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 to-transparent"/>
        {name}<ArrowRight className="hidden sm:block" size={20}/>
      </a>)}
  </div>
}

function Art({ item, large = false }) {
  return <div className="relative isolate aspect-[1.45] overflow-hidden bg-[#f3eee1]">
    <img src={'/crops/'+item.slug+'.jpg'} alt={item.name} loading={large ? 'eager' : 'lazy'} className="absolute inset-y-0 right-0 h-full w-[78%] object-cover"/>
    <div className="absolute inset-0 bg-linear-to-r from-[#f3eee1] via-[#f3eee1]/10 to-transparent"/>
    <img src={'/packets/'+item.slug+'.svg'} loading={large ? 'eager' : 'lazy'} alt={item.name+' packet design'} className="absolute top-[7%] left-[7%] h-[86%] -rotate-3 drop-shadow-xl transition-transform group-hover:rotate-0"/>
  </div>
}

function Add({ item }) {
  const packs = options(item.slug)
  return <div data-picker="" className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-sm text-ink-muted">Estimated price</span>
      <strong data-price="" className="text-2xl text-forest">{money(packs[0].paise)}</strong>
    </div>
    <select aria-label={item.title+' pack size'} className="w-full cursor-pointer rounded-xl border border-line bg-canvas px-3 py-3 font-semibold">
      {packs.map(pack => <option key={pack.id} value={pack.id} data-paise={pack.paise} data-label={pack.label}>{pack.label} · {money(pack.paise)}</option>)}
    </select>
    <button type="button" data-add={item.slug} data-name={item.title} className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-forest px-4 py-3 font-bold text-white hover:bg-leaf"><ShoppingCart size={18}/>Add to cart</button>
  </div>
}

export function ProductLinks({ crop, group, omit, featured, searchable, expanded }) {
  const picks = expanded ? ['tomato','marigold','watermelon','coriander','chilli','maize'] : ['tomato','marigold','watermelon']
  const list = omit ? growing[omit.slug][6].split(' ').map(slug => products.find(p => p.slug === slug)) :
    products.filter(p => (!crop || p.guide === crop) && (!group || group === p.group) && (!featured || picks.includes(p.slug)))
  return <section className="my-8" id={searchable ? 'products' : undefined}>
    <h2 className={crop ? 'text-xl font-bold text-forest' : heading}>{featured ? 'Featured seeds' : omit ? 'Related products' : crop || group ? 'Products' : 'All products'}</h2>
    {searchable && <>
      <div id="shop-tools" hidden className="mt-4 grid gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2">
        <label className="font-bold text-forest">Category
          <select id="shop-category" className="mt-1 block w-full rounded-xl border border-line bg-canvas p-3 font-normal">
            <option value="">All categories</option>
            {Object.entries(groups).map(([id,[name]])=><option value={id} key={id}>{name}</option>)}
          </select>
        </label>
        <label className="font-bold text-forest">Sort by
          <select id="shop-sort" className="mt-1 block w-full rounded-xl border border-line bg-canvas p-3 font-normal">
            <option value="">Store order</option><option value="name">Name A–Z</option>
            <option value="low">Starting price · low to high</option><option value="high">Starting price · high to low</option>
          </select>
        </label>
      </div>
      <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm"><span id="shop-count" role="status"/>
        <a href="/shop/#products" id="reset-search" hidden className="font-bold text-leaf underline">Clear all filters</a></div>
      <aside id="no-results" hidden className="mt-5 rounded-2xl bg-white p-6">
        <h3 className="text-xl font-bold text-forest">Can’t find your crop?</h3>
        <p className="my-2">Try another name or category, or ask us which varieties are available.</p>
        <a className="font-bold text-leaf underline" href="/contact/">Contact Tamim Seeds →</a>
      </aside>
    </>}
    <div className={'mt-5 grid gap-4 '+(crop ? '' : 'product-grid sm:grid-cols-2 lg:grid-cols-3')}>
      {list.map(p => <article key={p.url} data-search={p.title+' '+groups[p.group][0]+' '+p.use} className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-white hover:border-leaf hover:shadow-lg">
        <a href={p.url} className="flex-1">
        <Art item={p}/>
        <div className="card-info flex items-center justify-between gap-2 p-5"><div><h3 className="text-xl font-bold text-forest">{p.title}</h3><p className="text-ink-muted">{p.use}</p></div>
        <ArrowRight size={20} className="shrink-0"/></div></a>
        <div className="px-4 pb-4"><Add item={p}/></div>
      </article>)}
    </div>
  </section>
}

function Category({ group }) {
  const [name,intro] = groups[group]
  return <div className={wrap}>
    <a href="/shop/" className="font-bold text-leaf">← Seed catalog</a>
    <h1 className="mt-6 text-4xl font-extrabold text-forest">{name}</h1>
    <p className="mt-3 text-xl">{intro}</p>
    <ProductLinks group={group}/>
    <h2 className={heading}>Explore more categories</h2><Categories/>
  </div>
}

function GrowingGuide({ item }) {
  const guide = item ? defaults(item.slug).guide : {}
  const facts = [[CalendarDays,'Sowing season','season'],[Sprout,'Planting method','method'],[ShoppingBasket,item?.group === 'flowers' ? 'First flowers' : 'Harvest time','harvest']]
  return <section id="growing" className="scroll-mt-28 overflow-hidden rounded-3xl border border-line bg-white md:col-span-2">
    <dl className="grid gap-5 bg-forest p-6 text-white sm:grid-cols-3 sm:p-8">
      {facts.map(([Icon,label,value]) => <div key={label}>
        <dt className="flex items-center gap-2 text-sm font-bold text-gold"><Icon size={19}/>{label}</dt>
        <dd data-guide={value} className="mt-1 text-lg font-bold break-words">{guide[value]}</dd>
      </div>)}
    </dl>
    <div className="p-6 sm:p-8">
      <h2 className={heading}>{!item ? 'How to grow' : item.group === 'kits' ? 'How to grow your kit' : 'How to grow '+item.name.toLowerCase()}</h2>
      <ol className="my-6 grid gap-6 md:grid-cols-3">
        {['Sow','Care',item?.group === 'flowers' ? 'Cut flowers' : 'Harvest'].map((step,i) =>
          <li key={step}><h3 className="mb-2 flex items-center gap-3 text-xl font-bold text-forest"><span className="grid size-8 place-items-center rounded-full bg-gold text-sm">{i+1}</span>{step}</h3>
            <p data-guide={['sow','care','pick'][i]} className="leading-7 whitespace-pre-line break-words">{guide[['sow','care','pick'][i]]}</p></li>)}
      </ol>
      <p className="border-t border-line pt-4 text-sm text-ink-muted">Planning estimates for the West Bengal plains. Timing varies by variety and weather. Follow your packet instructions or <a className="font-bold text-leaf underline" href="/farmer-support/">ask about your district</a>.</p>
    </div>
  </section>
}

function Product({ item }) {
  const message = 'Hello Tamim Seeds, I am interested in ' + item.title + '. Please confirm availability, pack sizes and prices. My district is '
  return <div className={wrap}>
    <nav className="mb-7 flex gap-3 font-bold text-leaf"><a href="/shop/">Seeds</a> / <a href={category(item.group)}>{groups[item.group][0]}</a></nav>
    <div data-detail={item.slug} className="grid items-center gap-8 md:grid-cols-2">
      <figure><div className="overflow-hidden rounded-3xl"><Art item={item} large/></div>
        <figcaption className="mt-4 text-center text-sm text-ink-muted">Packet design preview · <a className="underline" href={'/packets/'+item.slug+'.svg'}>View full size</a> · <a className="underline" href="/packets/">All packets</a></figcaption>
      </figure>
      <article className="space-y-5">
        <p className="font-semibold text-leaf">{item.use}</p>
        <h1 className="text-4xl font-extrabold text-forest md:text-5xl">{item.title}</h1>
        <p className="text-lg">{item.description}</p>
        <div className="rounded-xl border-l-4 border-gold bg-white p-4"><p>{item.question}</p><a href="#growing" className="mt-2 inline-block font-bold text-leaf underline">See sowing and harvest guide ↓</a></div>
        <p>Choose a pack size and adjust quantities in your cart. Final prices and delivery are confirmed on WhatsApp.</p>
        <Add item={item}/>
        <a href={'https://wa.me/916294478219?text='+encodeURIComponent(message)} className="inline-flex items-center gap-2 rounded-full bg-gold px-5 py-3 font-bold text-forest-dark hover:bg-gold-hover"><MessageCircle size={18}/>Check availability</a>
        <p><a href={item.guide ? '/shop/'+item.guide.toLowerCase()+'/' : '/farmer-support/'} className="font-bold text-forest underline">{item.guide ? 'Read the crop guide' : 'Farmer support'}</a></p>
      </article>
      <GrowingGuide item={item}/>
    </div>
    <ProductLinks omit={item}/>
  </div>
}

function Cart() {
  return <div className={wrap}>
    <h1 className={heading}>Your cart</h1>
    <p className="mt-3 mb-7"><a href="/shop/" className="font-bold text-leaf underline">Continue shopping</a></p>
    <p id="cart-loading" role="status" className="rounded-2xl bg-white p-6 text-forest">Checking your cart and latest prices…</p>
    <p id="empty" hidden className="rounded-2xl bg-white p-6 text-xl">Your cart is empty. Choose a seed or garden kit to get started.</p>
    <div id="order" hidden className="grid items-start gap-6 md:grid-cols-[1.6fr_1fr]">
      <div>{products.flatMap(p => options(p.slug).map(pack => <article key={pack.id} data-row={pack.id} data-name={p.title} data-label={pack.label} data-paise={pack.paise} hidden className="mb-3 flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-white p-4">
        <img loading="lazy" className="w-16 shadow" src={'/packets/'+p.slug+'.svg'} alt=""/>
        <div className="flex-1"><a href={p.url} className="font-display font-bold text-forest">{p.title}</a>
          <p>{pack.label} · {money(pack.paise)} each</p>
          <strong data-line="" className="text-lg text-forest"/>
          <button className="mt-2 block cursor-pointer text-sm underline" data-change="remove">Remove</button></div>
        <div className="flex items-center rounded-full border border-line">
          <button className="size-11 cursor-pointer" data-change="-1" aria-label={'Decrease '+p.name+' '+pack.label}>−</button>
          <output className="min-w-6 text-center font-bold">1</output>
          <button className="size-11 cursor-pointer" data-change="1" aria-label={'Increase '+p.name+' '+pack.label}>+</button>
        </div>
      </article>))}</div>
      <aside className="space-y-4 rounded-2xl bg-forest p-6 text-white">
        <h2 className="text-2xl font-bold">Order request</h2>
        <p id="summary" aria-live="polite"/>
        <div className="flex flex-wrap justify-between gap-2 border-t border-white/30 pt-4 text-xl font-bold">Estimated total <output id="total" className="text-gold" aria-live="polite"/></div>
        <p className="text-sm">Delivery is extra and will be confirmed before you pay.</p>
        <label className="block">Delivery PIN code (optional)
          <input id="pin" inputMode="numeric" autoComplete="postal-code" maxLength={6} pattern="[1-9][0-9]{5}" aria-describedby="pin-error" className="mt-2 w-full rounded-xl bg-white p-3 text-ink" placeholder="6 digits"/>
        </label>
        <p hidden id="pin-error" role="alert" className="font-bold text-gold">Enter a six-digit PIN starting with 1–9, or leave it blank.</p>
        <p>Send your order in WhatsApp. The team will confirm stock, prices and delivery. No payment is taken here.</p>
        <div className="checkout-bar"><span id="mobile-total"/><a id="checkout" className="block rounded-full bg-gold px-4 py-3 text-center font-bold text-forest-dark">Place order on WhatsApp</a></div>
        <a href="/contact/" className="block text-center underline">Contact the team</a>
      </aside>
    </div>
    <ProductLinks featured/>
  </div>
}

function Collection() {
  return <section className={wrap}><h1 className={heading}>Seed packet collection</h1>
    <p className="mt-3 text-lg">Explore all 18 front designs. Final packaging and pack sizes may vary.</p>
    <div className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">{products.map(p =>
      <article data-packet={p.slug} className="rounded-xl border border-line bg-white p-4 text-center" key={p.slug}>
        <a href={p.url}><img loading="lazy" className="mx-auto w-full max-w-48 shadow-lg" width="600" height="900" src={'/packets/'+p.slug+'.svg'} alt={p.name+' packet'}/><h2 className="mt-5 font-bold text-forest">{p.title}</h2></a>
        <a className="text-sm underline" download href={'/packets/'+p.slug+'.svg'}>Download SVG</a>
      </article>)}</div></section>
}

function Credits() {
  return <section className={wrap}><h1 className={heading}>Crop photography</h1>
    <p className="my-5">These photographs illustrate crops and gardens. Images from Wikimedia Commons are framed to fit the website and packet previews. Each photograph and its cropped versions retain the licence shown below.</p>
    {products.map(p => {
      const c = credits[p.slug]
      return <p className="border-t border-line py-3" key={p.slug}><a href={c.source} className="font-bold underline">{p.name}</a> · {c.author} · {c.licenseUrl ? <a href={c.licenseUrl} className="underline">{c.license}</a> : c.license}</p>
    })}</section>
}

export const productPages = Object.fromEntries([
  ['/product/', ['Product', 'Choose a pack size and order from Tamim Seeds.', <div className={wrap}><section id="new-product"><h1 className={heading}>Loading product…</h1><a href="/shop/">See all seeds</a></section><template id="guide-template"><GrowingGuide/></template><section hidden className="my-8"><h2 className={heading}>Related products</h2><div className="product-grid mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"/></section></div>]],
  ['/cart/', ['Your cart', 'Review your seed selection and request a quote from Tamim Seeds.', <Cart/>]],
  ['/packets/', ['Packet collection', 'Explore all Tamim Seeds packet designs.', <Collection/>]],
  ['/photo-credits/', ['Photography credits', 'Crop photography sources and licences.', <Credits/>]],
  ...Object.entries(groups).map(([key,[name,intro]]) => [category(key), [name, intro, <Category group={key}/>]]),
  ...products.map(p => [p.url, [p.title+' – Pack sizes & growing guide',
    'Shop '+p.title.toLowerCase()+' from Tamim Seeds. '+p.use+'. Compare pack prices, check sowing and harvest times, and order on WhatsApp.', <Product item={p}/>]]),
])
