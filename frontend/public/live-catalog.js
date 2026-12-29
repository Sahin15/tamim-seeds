const endpoint = '/.netlify/functions/catalog'
const image = p => p.image ? endpoint+'?image='+p.slug : '/tamim-seeds.jpg'
const url = p => '/product/?id='+p.slug
const node = (tag, text, cls) => {
  const el = document.createElement(tag)
  if (text) el.textContent = text
  if (cls) el.className = cls
  return el
}

function picker(p) {
  const box = node('div', '', 'space-y-3')
  box.dataset.picker = ''
  const price = node('strong', '', 'text-2xl text-forest')
  price.dataset.price = ''
  const select = node('select', '', 'w-full rounded-xl border border-line bg-canvas px-3 py-3')
  select.setAttribute('aria-label', p.title+' pack size')
  for (const pack of p.packs) {
    const option = new Option(pack.label,pack.id)
    Object.assign(option.dataset,{label:pack.label,paise:pack.paise})
    select.add(option)
  }
  const button = node('button','Add to cart','min-h-12 w-full cursor-pointer rounded-full bg-forest px-4 py-3 font-bold text-white')
  Object.assign(button.dataset,{add:p.slug,name:p.title})
  box.append(price,select,button)
  return box
}
function populate(p) {
  const category = location.pathname.match(/^\/category\/([^/]+)/)?.[1]
  const grid = document.querySelector('#products .product-grid') || (category===p.group && document.querySelector('.product-grid'))
  if (grid) {
    const card=node('article','','flex flex-col overflow-hidden rounded-2xl border border-line bg-white')
    card.dataset.search=p.title+' '+p.group+' '+p.description
    const a=node('a','','flex-1')
    a.href=url(p)
    const img=node('img','','aspect-[1.45] w-full object-cover')
    img.src=image(p)
    img.alt=p.title
    img.loading='lazy'
    const info=node('div','','card-info p-5')
    info.append(node('h3',p.title,'text-xl font-bold text-forest'),node('p',p.description.slice(0,85)))
    a.append(img,info)
    const buy=node('div','','px-4 pb-4')
    buy.append(picker(p))
    card.append(a,buy)
    grid.prepend(card)
  }
  const template=document.querySelector('[data-row]')
  if (template) for (const pack of p.packs) {
    const row=template.cloneNode(true)
    Object.assign(row.dataset,{row:pack.id,label:pack.label,name:p.title,paise:pack.paise})
    row.querySelector('img').src=image(p)
    const link=row.querySelector('a')
    link.href=url(p)
    link.textContent=p.title
    for (const b of row.querySelectorAll('[aria-label]')) b.setAttribute('aria-label',(b.dataset.change==='1'?'Increase ':'Decrease ')+p.title+' '+pack.label)
    template.parentElement.append(row)
  }
  const detail=document.getElementById('new-product')
  if (detail && new URLSearchParams(location.search).get('id')===p.slug) {
    document.title=p.title+' | Tamim Seeds'
    const img=node('img','','w-full rounded-3xl')
    img.src=image(p)
    img.alt=p.title
    const info=node('article','','space-y-5')
    const back=node('a','← Shop seeds','font-bold text-leaf')
    back.href='/shop/'
    info.append(back,node('h1',p.title,'text-4xl font-extrabold text-forest'),node('p',p.description,'text-lg'),picker(p))
    detail.classList.add('grid','items-center','gap-8','md:grid-cols-2')
    detail.replaceChildren(img,info)
  }
}

export async function loadCatalog(money) {
  const detail=document.getElementById('new-product')
  if (!detail && !document.querySelector('[data-picker],[data-row]')) return
  const response=await fetch(endpoint,{cache:'no-store',signal:AbortSignal.timeout(12000)})
  if (!response.ok) throw Error('Catalog unavailable')
  const {items}=await response.json()
  const amounts=new Map()
  if (detail) detail.querySelector('h1').textContent='Product not found'
  for (const item of [...items].reverse()) {
    if (item.slug.startsWith('new-')) populate(item)
    for (const pack of item.packs) amounts.set(pack.id,pack.paise)
  }
  for (const option of document.querySelectorAll('[data-picker] option')) {
    const value=amounts.get(option.value)
    if (!value) throw Error('Pack not found')
    option.dataset.paise=value
    option.textContent=option.dataset.label+' · '+money(value)
  }
  for (const row of document.querySelectorAll('[data-row]')) {
    const value=amounts.get(row.dataset.row)
    if (!value) throw Error('Pack not found')
    row.dataset.paise=value
    row.querySelector('p').textContent=row.dataset.label+' · '+money(value)+' each'
  }
}
