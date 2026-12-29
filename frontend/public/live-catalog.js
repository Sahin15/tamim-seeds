const endpoint = '/.netlify/functions/catalog'
const image = p => p.image ? endpoint+'?image='+(p.imageKey || p.slug) :
  p.slug.startsWith('new-') ? '/tamim-seeds.jpg' : '/crops/'+p.slug+'.jpg'
const url = p => p.slug.startsWith('new-') ? '/product/?id='+p.slug : '/product/'+p.slug+'/'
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
function productCard(p) {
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
    return card
}

function showDetails(page, item, bySlug) {
  const guide=page.querySelector('#growing')
  if (guide && item.guide!==undefined) {
    const flowers=item.group==='flowers'
    guide.querySelector('[data-guide="harvest"]').previousElementSibling.lastChild.textContent=flowers?'First flowers':'Harvest time'
    guide.querySelector('[data-guide="pick"]').previousElementSibling.lastChild.textContent=flowers?'Cut flowers':'Harvest'
    for (const field of guide.querySelectorAll('[data-guide]')) {
      const value=item.guide?.[field.dataset.guide]
      if (value) field.textContent=value
      else field.parentElement.remove()
    }
    if (!guide.querySelector('dd')) guide.querySelector('dl').remove()
    if (!guide.querySelector('li')) guide.querySelector('ol').parentElement.remove()
    else {
      if (page.id==='new-product' || page.dataset.renamed) guide.querySelector('h2').textContent='How to grow'
      guide.querySelectorAll('li span').forEach((n,i)=>n.textContent=i+1)
    }
    if (!guide.querySelector('[data-guide]')) {
      guide.remove()
      page.querySelector('a[href="#growing"]')?.remove()
    }
  }
  const grid=page.parentElement.querySelector('.product-grid')
  if (!grid || !item.related) return
  const cards=new Map(Array.from(grid.children,c=>[c.querySelector('[data-add]').dataset.add,c]))
  grid.replaceChildren(...item.related.filter(id=>bySlug.has(id)).map(id=>cards.get(id) || productCard(bySlug.get(id))))
  grid.parentElement.hidden=!grid.childElementCount
}

function populate(p, template, cart, existing) {
  const category = location.pathname.match(/^\/category\/([^/]+)/)?.[1]
  const grid = document.querySelector('#products .product-grid') || (category===p.group && document.querySelector('.product-grid'))
  if (grid && !existing) grid.prepend(productCard(p))
  if (template) for (const pack of p.packs) {
    const row=template.cloneNode(true)
    Object.assign(row.dataset,{row:pack.id,label:pack.label,name:p.title,paise:pack.paise})
    row.querySelector('img').src=p.image || p.slug.startsWith('new-') ? image(p) : '/packets/'+p.slug+'.svg'
    const link=row.querySelector('a')
    link.href=url(p)
    link.textContent=p.title
    for (const b of row.querySelectorAll('[aria-label]')) b.setAttribute('aria-label',(b.dataset.change==='1'?'Increase ':'Decrease ')+p.title+' '+pack.label)
    cart.append(row)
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
    detail.replaceChildren(img,info,document.getElementById('guide-template').content.cloneNode(true))
  }
}

export async function loadCatalog(money) {
  const detail=document.getElementById('new-product')
  if (!detail && !document.querySelector('[data-picker],[data-row],[data-packet]')) return
  const response=await fetch(endpoint,{cache:'no-store',signal:AbortSignal.timeout(12000)})
  if (!response.ok) throw Error('Catalog unavailable')
  const {items,version}=await response.json()
  const bySlug=new Map(items.map(item=>[item.slug,item]))
  const category=location.pathname.match(/^\/category\/([^/]+)/)?.[1]
  const template=document.querySelector('[data-row]')
  const cart=template?.parentElement
  if (cart) cart.replaceChildren()
  const existing=new Set()
  for (const card of document.querySelectorAll('[data-packet]')) {
    const p=bySlug.get(card.dataset.packet)
    if (!p || p.image || p.title!==card.querySelector('h2').textContent) card.remove()
  }
  for (const button of document.querySelectorAll('[data-add]')) {
    const p=bySlug.get(button.dataset.add)
    const card=button.closest('[data-search]')
    const page=button.closest('[data-detail]')
    if (!p || (category && category!==p.group)) {
      if (card) card.remove()
      if (page) {
        document.title='Product unavailable | Tamim Seeds'
        document.querySelector('meta[name="robots"]').content='noindex,follow'
        document.querySelector('script[type="application/ld+json"]')?.remove()
        const back=node('a','Browse available seeds','underline')
        back.href='/shop/'
        page.replaceChildren(node('h1','This product is no longer available','text-2xl font-bold'),back)
      }
      continue
    }
    existing.add(p.slug)
    if (!p.edited) continue
    button.closest('[data-picker]').replaceWith(picker(p))
    const renamed=button.dataset.name!==p.title
    if (card) {
      card.dataset.search=p.title+' '+p.group+' '+p.description
      card.querySelector('h3').textContent=p.title
      card.querySelector('p').textContent=p.description.slice(0,85)
    }
    if (page) {
      document.title=p.title+' | Tamim Seeds'
      document.querySelector('meta[name="description"]').content=p.description
      const schema=document.querySelector('script[type="application/ld+json"]')
      if (schema) {
        const data=JSON.parse(schema.textContent)
        const product=data['@graph'].find(entry=>entry['@type']==='Product')
        Object.assign(product,{name:p.title,description:p.description,image:new URL(image(p),location.origin).href,category:p.group})
        const trail=data['@graph'].find(entry=>entry['@type']==='BreadcrumbList').itemListElement
        Object.assign(trail.at(-2),{name:p.group,item:location.origin+'/category/'+p.group+'/'})
        trail.at(-1).name=p.title
        schema.textContent=JSON.stringify(data)
      }
      page.querySelector('h1').textContent=p.title
      page.querySelector('h1 + p').textContent=p.description
      const groupLink=page.previousElementSibling.querySelector('a:last-child')
      groupLink.href='/category/'+p.group+'/'
      groupLink.textContent={vegetables:'Vegetables',herbs:'Herbs and greens',fruits:'Melons',field:'Field crops',flowers:'Flowers',kits:'Garden kits'}[p.group]
      const chat=page.querySelector('a[href^="https://wa.me/"]')
      chat.href='https://wa.me/916294478219?text='+encodeURIComponent('Please confirm availability for '+p.title)
      if (renamed) {
        page.dataset.renamed='true'
        if (!p.guide) page.querySelector('#growing')?.remove()
        page.querySelector('article > p:first-child').remove()
        page.querySelector('article > div:first-of-type').remove()
        page.querySelector('article > p:last-child').remove()
      }
    }
    if (p.image || renamed) {
      const photo=node('img','','aspect-[1.45] w-full rounded-xl object-cover')
      photo.src=image(p)
      photo.alt=p.title
      if (page) page.querySelector('figure').replaceChildren(photo)
      if (card) card.querySelector('a > div:first-child').replaceWith(photo)
    }
  }
  for (const grid of document.querySelectorAll('.product-grid')) {
    if (!grid.childElementCount && !category && !grid.closest('#products')) grid.parentElement.hidden=true
  }
  const amounts=new Map()
  if (detail) detail.querySelector('h1').textContent='Product not found'
  for (const item of [...items].reverse()) {
    populate(item,template,cart,existing.has(item.slug))
    for (const pack of item.packs) amounts.set(pack.id,pack.paise)
  }
  const page=detail || document.querySelector('[data-detail]')
  const current=page && bySlug.get(detail ? new URLSearchParams(location.search).get('id') : page.dataset.detail)
  if (current) showDetails(page,current,bySlug)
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
  return {amounts,version,items}
}
