import { ArrowRight, Carrot, Cherry, Flower2, Leaf, MessageCircle, Sprout, Wheat } from 'lucide-react'

const groups = {
  vegetables: ['Vegetables', Carrot, 'bg-orange-100', 'Compare fruit shape, colour and harvest habits for your kitchen or local market.'],
  herbs: ['Herbs and greens', Leaf, 'bg-lime-100', 'Choose between fresh leaves, aromatic herbs and crops grown for their seeds.'],
  fruits: ['Melons', Cherry, 'bg-rose-100', 'Compare the space your vines need and the fruit size you prefer.'],
  flowers: ['Flowers', Flower2, 'bg-yellow-100', 'Find flowers for beds, containers or cutting.'],
  field: ['Field crops', Wheat, 'bg-amber-100', 'Plan a field enquiry around your acreage, sowing window and intended harvest.'],
  kits: ['Garden kits', Sprout, 'bg-teal-100', 'Compare mixed seed kits for kitchen gardens and balconies.'],
}

const products = [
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
  group, name, use, description, question, guide,
  title: name + (group === 'kits' ? '' : ' seeds'),
  url: '/product/' + name.toLowerCase().replaceAll(' ', '-') + '/',
}))

const wrap = 'mx-auto max-w-6xl px-5 py-12 sm:px-8'
const heading = 'text-3xl font-extrabold text-forest'
const category = key => '/category/' + key + '/'

export function Categories() {
  return <div className="my-8 grid grid-cols-2 gap-3 md:grid-cols-3">
    {Object.entries(groups).map(([key,[name,Icon,color]]) =>
      <a key={key} href={category(key)} className={'flex flex-wrap items-center gap-3 rounded-2xl p-4 font-display font-bold text-forest hover:ring-2 hover:ring-leaf '+color}>
        <Icon size={26}/><span>{name}</span><ArrowRight className="ml-auto hidden sm:block" size={18}/>
      </a>)}
  </div>
}

function Art({ item, large }) {
  const [,Icon,color] = groups[item.group]
  if (item.guide && item.guide !== 'Flower') return <img src={'/demo/'+item.guide.toLowerCase()+'.jpg'} alt="" className="size-full object-cover"/>
  return <div className={'flex size-full items-center justify-center '+color}>
    <Icon size={large ? 140 : 50} strokeWidth={1.25} className="text-forest"/>
  </div>
}

export function ProductLinks({ crop, group, omit }) {
  const list = products.filter(p => (!crop || p.guide === crop) && (!group || group === p.group) && p !== omit)
  return <section className="my-8">
    <h2 className={crop ? 'text-xl font-bold text-forest' : heading}>{omit ? 'More in this category' : crop || group ? 'Products' : 'All products'}</h2>
    <div className={'mt-5 grid gap-4 '+(crop ? '' : 'sm:grid-cols-2 lg:grid-cols-3')}>
      {list.map(p => <a key={p.url} href={p.url} className="flex items-center gap-4 rounded-2xl border border-line bg-white p-3 hover:border-leaf hover:shadow-sm">
        <div className="size-20 shrink-0 overflow-hidden rounded-xl"><Art item={p}/></div>
        <div><h3 className="font-bold text-forest">{p.title}</h3><p className="text-sm text-ink-muted">{p.use}</p></div>
        <ArrowRight size={16} className="ml-auto shrink-0"/>
      </a>)}
    </div>
  </section>
}

function Category({ group }) {
  const [name,,,intro] = groups[group]
  return <div className={wrap}>
    <a href="/shop/" className="font-bold text-leaf">← Seed catalog</a>
    <h1 className="mt-6 text-4xl font-extrabold text-forest">{name}</h1>
    <p className="mt-3 text-xl">{intro}</p>
    <ProductLinks group={group}/>
    <h2 className={heading}>Explore more categories</h2><Categories/>
  </div>
}

function Product({ item }) {
  const message = 'Hello Tamim Seeds, I am interested in ' + item.title + '. Please confirm availability, pack sizes and prices. My district is '
  return <div className={wrap}>
    <nav className="mb-7 flex gap-3 font-bold text-leaf"><a href="/shop/">Seeds</a> / <a href={category(item.group)}>{groups[item.group][0]}</a></nav>
    <div className="grid items-center gap-8 md:grid-cols-2">
      <div className="aspect-4/3 overflow-hidden rounded-3xl"><Art item={item} large/></div>
      <article className="space-y-5">
        <p className="font-semibold text-leaf">{item.use}</p>
        <h1 className="text-4xl font-extrabold text-forest md:text-5xl">{item.title}</h1>
        <p className="text-lg">{item.description}</p>
        <div className="rounded-xl border-l-4 border-gold bg-white p-5"><h2 className="font-bold">Before you enquire</h2><p>{item.question}</p></div>
        <p>Send your district and quantity to confirm availability, pack sizes, prices and delivery.</p>
        <a href={'https://wa.me/916294478219?text='+encodeURIComponent(message)} className="inline-flex items-center gap-2 rounded-full bg-gold px-5 py-3 font-bold text-forest-dark hover:bg-gold-hover"><MessageCircle size={18}/>Check availability</a>
        <p><a href={item.guide ? '/shop/'+item.guide.toLowerCase()+'/' : '/farmer-support/'} className="font-bold text-forest underline">{item.guide ? 'Read the crop guide' : 'Farmer support'}</a></p>
      </article>
    </div>
    <ProductLinks group={item.group} omit={item}/>
  </div>
}

export const productPages = Object.fromEntries([
  ...Object.entries(groups).map(([key,[name,,,intro]]) => [category(key), [name, intro, <Category group={key}/>]]),
  ...products.map(p => [p.url, [p.title, p.use + '. Enquire about ' + p.title + ' at Tamim Seeds.', <Product item={p}/>]]),
])
