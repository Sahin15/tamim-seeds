import { loadCatalog } from './live-catalog.js?v=6'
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
    byId('empty').hidden = lines.length > 0
    byId('order').hidden = !lines.length
    byId('summary').textContent = total + (total === 1 ? ' item' : ' items') + ' in your cart'
    byId('total').textContent = money(subtotal)
    byId('mobile-total').textContent = money(subtotal)
    const message = ['Hello Tamim Seeds, I would like to order:', ...lines,
      'Estimated total before delivery: ' + money(subtotal),
      pin.value ? 'Delivery PIN: ' + pin.value : '',
      'Please confirm pack sizes, availability and the total including delivery.'].filter(Boolean).join('\n')
    checkout.href = 'https://wa.me/916294478219?text=' + encodeURIComponent(message)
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
  pin?.addEventListener('input', refresh)
  checkout?.addEventListener('click', async event => {
    event.preventDefault()
    if (!pin.reportValidity()) return
    try {
      const response=await fetch('/.netlify/functions/catalog',{cache:'no-store',signal:AbortSignal.timeout(10000)})
      if (!response.ok) throw Error()
      if ((await response.json()).version!==catalog.version) {
        alert('The catalog changed. Please review the updated cart before ordering.')
        location.reload()
        return
      }
      refresh()
      if (!byId('order').hidden) location.assign(checkout.href)
    } catch { alert('Unable to check the latest prices. Please try again.') }
  })
  function sync() { cart = read(); updatePrices(); refresh() }
  window.addEventListener('pageshow', e => e.persisted ? location.reload() : sync())
  window.addEventListener('storage', sync)
  sync()

  const query = new URLSearchParams(location.search).get('q')?.trim()
  if (query && byId('products')) {
    document.querySelector('input[name="q"]').value = query
    const terms = query.toLowerCase().split(/\s+/)
    let matches = 0
    for (const card of byId('products').querySelectorAll('[data-search]')) {
      card.hidden = !terms.every(term => card.dataset.search.toLowerCase().includes(term))
      if (!card.hidden) matches++
    }
    byId('products').querySelector('h2').textContent = (matches || 'No') + (matches === 1 ? ' result' : ' results') + ' for “' + query + '”'
    byId('reset-search').hidden = false
  }
})()
