import { loadCatalog } from './live-catalog.js'
;(async () => {
  const key = 'tamim.cart.v1'
  const money = paise => '₹' + (paise / 100).toLocaleString('en-IN')
  try {
    await loadCatalog(money)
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

  function refresh() {
    const total = Object.values(cart).reduce((sum, n) => sum + n, 0)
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
    const slug = selected?.value || button.closest('[data-row]').dataset.row
    const count = cart[slug] || 0
    const next = button.dataset.change === 'remove' ? 0 : count + Number(button.dataset.change || 1)
    if (next > 999) return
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
      status.textContent = button.dataset.name + ' (' + selected.dataset.label + ') added · View cart →'
      status.hidden = false
      clearTimeout(timer)
      timer = setTimeout(() => { status.hidden = true }, 4000)
    }
  })
  pin?.addEventListener('input', refresh)
  checkout?.addEventListener('click', event => {
    if (!pin.reportValidity()) event.preventDefault()
    else refresh()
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
