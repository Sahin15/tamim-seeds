(() => {
  const key = 'tamim.cart.v1'
  const byId = id => document.getElementById(id)
  const rows = [...document.querySelectorAll('[data-row]')]
  const pin = byId('pin')
  const checkout = byId('checkout')
  const status = byId('cart-status')
  let timer

  function read() {
    try {
      return Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem(key) || '{}'))
        .filter(([slug, n]) => /^[a-z-]+$/.test(slug) && Number.isInteger(n) && n > 0 && n <= 999))
    } catch { return {} }
  }
  let cart = read()

  function refresh() {
    const total = Object.values(cart).reduce((sum, n) => sum + n, 0)
    byId('cart-count').textContent = total
    if (!checkout) return
    const lines = []
    for (const row of rows) {
      const n = cart[row.dataset.row] || 0
      row.hidden = !n
      if (!n) continue
      row.querySelector('output').textContent = n
      row.querySelector('[data-change="-1"]').disabled = n <= 1
      row.querySelector('[data-change="1"]').disabled = n >= 999
      lines.push(row.dataset.name + ' × ' + n)
    }
    byId('empty').hidden = lines.length > 0
    byId('order').hidden = !lines.length
    byId('summary').textContent = total + (total === 1 ? ' item' : ' items') + ' in your cart'
    const message = ['Hello Tamim Seeds, I would like to order:', ...lines,
      pin.value ? 'Delivery PIN: ' + pin.value : '',
      'Please confirm pack sizes, availability and the total including delivery.'].filter(Boolean).join('\n')
    checkout.href = 'https://wa.me/916294478219?text=' + encodeURIComponent(message)
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-add],[data-change]')
    if (!button) return
    const slug = button.dataset.add || button.closest('[data-row]').dataset.row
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
      status.textContent = button.dataset.name + ' added · View cart →'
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
  function sync() { cart = read(); refresh() }
  window.addEventListener('pageshow', sync)
  window.addEventListener('storage', sync)
  refresh()

  const query = new URLSearchParams(location.search).get('q')?.trim()
  if (query && byId('products')) {
    document.querySelector('input[name="q"]').value = query
    const terms = query.toLowerCase().split(/\s+/)
    let matches = 0
    for (const card of byId('products').querySelectorAll('[data-search]')) {
      card.hidden = !terms.every(term => card.dataset.search.toLowerCase().includes(term))
      if (!card.hidden) matches++
    }
    byId('products').querySelector('h2').textContent = (matches || 'No') + ' results for “' + query + '”'
    byId('reset-search').hidden = false
  }
})()
