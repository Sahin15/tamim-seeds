import { loadCatalog } from './live-catalog.js?v=11'
;(async () => {
  const key = 'tamim.cart.v1'
  document.getElementById('bulk-form')?.addEventListener('submit',event=>{
    event.preventDefault()
    const {buyer,customer,order,pin,timing}=Object.fromEntries(new FormData(event.target))
    const message=['Hello Tamim Seeds, please share a bulk quote.',
      'Buyer: '+customer+' ('+buyer+')', 'Requirements:',order,'Delivery PIN: '+pin,
      'Needed by: '+timing,'Please confirm available packs, pricing, freight and dispatch date.'].join('\n')
    location.assign('https://wa.me/916294478219?text='+encodeURIComponent(message))
  })
  document.getElementById('season-plan')?.addEventListener('submit',event=>{
    event.preventDefault()
    const {space,crop,district,month}=Object.fromEntries(new FormData(event.target))
    const message=['Hello Tamim Seeds, could you suggest varieties and pack sizes?', 'Crop: '+crop, 'District: '+district, 'Space: '+space, 'Sowing month: '+month].join('\n')
    location.assign('https://wa.me/916294478219?text='+encodeURIComponent(message))
  })
  const money = paise => '₹' + (paise / 100).toLocaleString('en-IN')
  let catalog
  try {
    catalog = await loadCatalog(money)
  } catch {
    document.getElementById('cart-loading')?.remove()
    const message = document.createElement('p')
    message.className='bg-gold p-4 text-center font-bold'
    message.textContent='Live prices unavailable. Refresh to try again or contact us on +91 6294 478 219.'
    document.querySelector('main').prepend(message)
    return
  }
  document.documentElement.classList.add('catalog-ready')
  const byId = id => document.getElementById(id)
  const rows = [...document.querySelectorAll('[data-row]')]
  const pin = byId('pin')
  const checkout = byId('checkout')
  const status = byId('cart-status')
  const productSelect=byId('compare-product')
  if (productSelect && catalog) {
    const quantity=byId('compare-count')
    const lines=byId('compare-lines')
    const items=[...catalog.items].sort((a,b)=>a.title.localeCompare(b.title))
    productSelect.replaceChildren(...items.map(p=>new Option(p.title,p.slug)))
    function compare() {
      const item=items.find(p=>p.slug===productSelect.value)
      const count=quantity.valueAsNumber
      if (!item) { lines.textContent='Please contact us for product availability.'; return }
      if (!Number.isInteger(count) || count<1 || count>999) {
        lines.textContent='Enter a whole number from 1 to 999.'
        return
      }
      lines.replaceChildren(...item.packs.map(pack=>{
        const row=document.createElement('div')
        const size=document.createElement('div')
        size.textContent=pack.label
        const each=document.createElement('small')
        each.textContent=money(pack.paise)+' × '+count
        size.append(each)
        const total=document.createElement('strong')
        total.textContent=money(pack.paise*count)
        const add=document.createElement('button')
        add.type='button'
        add.textContent='Add '+count
        add.setAttribute('aria-label','Add '+count+' × '+item.title+' '+pack.label+' to cart')
        Object.assign(add.dataset,{add:item.slug,pack:pack.id,label:pack.label,name:item.title,count:String(count)})
        row.append(size,total,add)
        return row
      }))
    }
    quantity.addEventListener('input',compare)
    productSelect.addEventListener('change',compare)
    compare()
  }
  let timer
  const narrow = matchMedia('(max-width: 639px)')
  function compactPacks() {
    for (const option of document.querySelectorAll('.product-grid option')) {
      option.textContent = option.dataset.label + (narrow.matches ? '' : ' · ' + money(Number(option.dataset.paise)))
    }
  }
  compactPacks()
  narrow.addEventListener('change', compactPacks)
  function updatePrices() {
    for (const picker of document.querySelectorAll('[data-picker]')) {
      const selected = picker.querySelector('select').selectedOptions[0]
      picker.querySelector('[data-price]').textContent = money(Number(selected.dataset.paise))
    }
  }
  document.addEventListener('change', updatePrices)

  function read() {
    try {
      return Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem(key) || '{}'))
        .filter(([slug, n]) => /^[a-z0-9-]+(:[a-zA-Z0-9-]+)?$/.test(slug) && Number.isInteger(n) && n > 0 && n <= 999))
    } catch { return {} }
  }
  let cart = read()
  if (checkout && Object.keys(cart).some(id=>!catalog.amounts.has(id))) {
    cart=Object.fromEntries(Object.entries(cart).filter(([id])=>catalog.amounts.has(id)))
    try { localStorage.setItem(key, JSON.stringify(cart)) } catch {}
    const warning=document.createElement('p')
    warning.className='rounded-xl bg-gold p-4 font-bold'
    warning.textContent='A product or pack size was removed from the store. Please review your cart.'
    byId('empty').before(warning)
  }

  function refresh() {
    const total = Object.entries(cart).reduce((sum, [id,n]) => sum + (catalog && !catalog.amounts.has(id) ? 0 : n), 0)
    byId('cart-count').textContent = total
    byId('mobile-count').hidden = !total
    byId('mobile-count').textContent = total
    if (!checkout) return
    const lines = []
    let subtotal = 0
    for (const row of rows) {
      const n = cart[row.dataset.row] || 0
      row.hidden = !n
      if (!n) continue
      row.querySelector('output').textContent = n
      row.querySelector('[data-change="-1"]').disabled = n <= 1
      row.querySelector('[data-change="1"]').disabled = n >= 999
      const price = Number(row.dataset.paise)
      subtotal += n * price
      row.querySelector('[data-line]').textContent = money(n * price)
      lines.push(row.dataset.name + ' (' + row.dataset.label + ') × ' + n + ' @ ' + money(price) + ' = ' + money(n * price))
    }
    byId('cart-loading')?.remove()
    byId('empty').hidden = lines.length > 0
    byId('order').hidden = !lines.length
    byId('summary').textContent = total + (total === 1 ? ' item' : ' items') + ' in your cart'
    byId('total').textContent = money(subtotal)
    byId('mobile-total').textContent = money(subtotal)
    const message = ['Hello Tamim Seeds, I would like to order:', ...lines,
      'Estimated total before delivery: ' + money(subtotal),
      pin.value ? 'Delivery PIN: ' + pin.value : '',
      'Please confirm pack sizes, availability and the total including delivery.'].filter(Boolean).join('\n')
    if (pin.validity.valid) checkout.href = 'https://wa.me/916294478219?text=' + encodeURIComponent(message)
    else checkout.href='#pin'
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-add],[data-change]')
    if (!button) return
    const selected = button.closest('[data-picker]')?.querySelector('select').selectedOptions[0]
    const slug = button.dataset.pack || selected?.value || button.closest('[data-row]').dataset.row
    const count = cart[slug] || 0
    const next = button.dataset.change === 'remove' ? 0 : count + Number(button.dataset.change || button.dataset.count || 1)
    if (next > 999) return alert('The cart limit is 999 packs per size. Use Bulk orders for larger quantities.')
    if (next > 0) cart[slug] = next
    else delete cart[slug]
    try { localStorage.setItem(key, JSON.stringify(cart)) }
    catch {
      status.textContent = 'Cart storage unavailable. Contact us to order.'
      status.href = '/contact/'
      status.hidden = false
      return
    }
    refresh()
    if (button.dataset.add) {
      status.textContent = button.dataset.name + ' (' + (button.dataset.label || selected.dataset.label) + ') added · View cart →'
      status.hidden = false
      clearTimeout(timer)
      timer = setTimeout(() => { status.hidden = true }, 4000)
    }
  })
  function validatePin() {
    const invalid=!pin.validity.valid
    pin.setAttribute('aria-invalid',String(invalid))
    byId('pin-error').hidden=!invalid
    return !invalid
  }
  pin?.addEventListener('blur',validatePin)
  pin?.addEventListener('input',()=>{
    if (pin.getAttribute('aria-invalid')==='true' || pin.value.length===6) validatePin()
    refresh()
  })
  let checking=false
  checkout?.addEventListener('click', async event => {
    event.preventDefault()
    if (checking) return
    if (!validatePin()) { pin.focus(); return }
    checking=true
    const label=checkout.textContent
    checkout.textContent='Checking prices…'
    try {
      const response=await fetch('/.netlify/functions/catalog',{cache:'no-store',signal:AbortSignal.timeout(10000)})
      if (!response.ok) throw Error()
      if ((await response.json()).version!==catalog.version) {
        alert('The catalog changed. Please review the updated cart before ordering.')
        location.reload()
        return
      }
      refresh()
      if (!byId('order').hidden && validatePin()) location.assign(checkout.href)
    } catch { alert('Unable to check the latest prices. Please try again.') }
    finally { checking=false; checkout.textContent=label }
  })
  function sync() { cart = read(); updatePrices(); refresh() }
  window.addEventListener('pageshow', e => e.persisted ? location.reload() : sync())
  window.addEventListener('storage', sync)
  sync()


  if (!byId('shop-tools') || !catalog) return
  const params=new URLSearchParams(location.search)
  const query=params.get('q')?.trim() || ''
  const terms=query.toLowerCase().split(/\s+/)
  const category=byId('shop-category'), sort=byId('shop-sort')
  const grid=byId('products').querySelector('.product-grid')
  const aliases={okra:'bhindi ladyfinger ladies finger ঢেঁড়স',brinjal:'baingan eggplant begun বেগুন',fenugreek:'methi মেথি',
    coriander:'dhania dhone cilantro ধনে',palak:'spinach পালং','bottle-gourd':'lauki lau লাউ',chilli:'chili mirch lonka মরিচ লঙ্কা',
    cucumber:'kheera shosha শসা',tomato:'tamatar টমেটো',maize:'corn bhutta ভুট্টা',mustard:'sarson সরিষা',watermelon:'tarbooj তরমুজ'}
  const items=new Map(catalog.items.map(p=>[p.slug,p]))
  const entries=Array.from(grid.children,card=>{
    const p=items.get(card.querySelector('[data-add]').dataset.add)
    const text=[card.dataset.search,p.title,p.description,p.group,aliases[p.slug],...p.packs.map(pack=>pack.label)].join(' ').toLowerCase()
    return {card,p,text,price:Math.min(...p.packs.map(pack=>pack.paise))}
  })
  document.querySelector('input[name="q"]').value=query
  if(query) byId('products').querySelector('h2').textContent='Results for “'+query+'”'
  for(const [select,key] of [[category,'category'],[sort,'sort']]){
    select.value=params.get(key)||''
    if(select.selectedIndex<0) select.value=''
    select.addEventListener('change',()=>{
      if(select.value) params.set(key,select.value)
      else params.delete(key)
      const url=new URL(location.href)
      url.search=params.toString()
      url.hash='products'
      history.replaceState(null,'',url)
      applyFilters()
    })
  }
  function applyFilters(){
    const ordered=entries.slice()
    if(sort.value==='name') ordered.sort((a,b)=>a.p.title.localeCompare(b.p.title))
    if(sort.value==='high'||sort.value==='low') ordered.sort((a,b)=>(a.price-b.price)*(sort.value==='high'?-1:1))
    let count=0
    for(const {card,p,text} of ordered){
      card.hidden=!!(category.value && p.group!==category.value) || !terms.every(term=>text.includes(term))
      if(!card.hidden) count++
      grid.append(card)
    }
    grid.classList.toggle('single-result',count===1)
    byId('shop-count').textContent=count+(count===1?' product':' products')
    byId('no-results').hidden=count>0
    byId('reset-search').hidden=!(query||category.value||sort.value)
  }
  byId('shop-tools').hidden=false
  applyFilters()
})()
