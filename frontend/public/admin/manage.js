const el = id => document.getElementById(id)
const login = el('login'), editor = el('editor'), notice = el('notice')
let version
function signedIn(ok) {
  login.hidden = ok
  editor.hidden = el('logout').hidden = !ok
  if (!ok) el('list').replaceChildren()
}
async function api(action, extra = {}) {
  const r = await fetch('/.netlify/functions/catalog', {method:'POST', headers:{'Content-Type':'application/json'},body:JSON.stringify({action,version,...extra})})
  const data = await r.json()
  if (r.status === 401) signedIn(false)
  if (!r.ok) throw Error(data.error || 'Could not save changes.')
  return data
}
async function run(task) {
  notice.textContent = 'Working…'
  document.querySelectorAll('button').forEach(b=>b.disabled=true)
  try { notice.textContent = await task() || '' }
  catch (e) { notice.textContent = e.message }
  finally { document.querySelectorAll('button').forEach(b=>b.disabled=false) }
}
function field(label,type,value='') {
  const wrap = document.createElement('label'), input = document.createElement('input')
  wrap.textContent = label
  input.type = type
  input.required = true
  if (type === 'number') Object.assign(input,{min:'0.01',step:'0.01',max:'1000000'})
  else { input.maxLength=24; input.placeholder='10 g' }
  input.value=value
  wrap.append(input)
  return wrap
}
const paise = input => Math.round(input.valueAsNumber*100)
function addPack() {
  const row = document.createElement('div')
  row.className = 'row'
  row.append(field('Pack size','text'),field('Price (₹)','number'))
  if (el('packs').childElementCount) {
    const remove=document.createElement('button')
    remove.type='button'
    remove.textContent='Remove'
    remove.onclick=()=>{ row.remove(); el('more').hidden=false }
    row.append(remove)
  }
  el('packs').append(row)
  el('more').hidden=el('packs').childElementCount>=8
}
function filter() {
  for (const form of el('list').children) form.hidden=!form.querySelector('h2').textContent.toLowerCase().includes(el('filter').value.trim().toLowerCase())
}
async function load() {
  const data = await api('session')
  signedIn(true)
  version = data.version
  el('list').replaceChildren()
  for (const item of data.items) {
    const form=document.createElement('form')
    const heading=document.createElement('h2'), fields=document.createElement('div'), save=document.createElement('button')
    heading.textContent=item.title
    fields.className='row'
    for (const pack of item.packs) fields.append(field(pack.label+' (₹)','number',pack.paise/100))
    save.textContent='Save prices'
    form.append(heading,fields,save)
    form.onsubmit=event=>{
      event.preventDefault()
      run(async()=>{
        await api('prices',{slug:item.slug,values:Array.from(fields.querySelectorAll('input'),paise)})
        version++
        return item.title+' prices saved.'
      })
    }
    el('list').append(form)
  }
  filter()
}
login.onsubmit=e=>{
  e.preventDefault()
  run(async()=>{
    const credentials=Object.fromEntries(new FormData(login))
    login.reset()
    await api('login',credentials)
    await load()
  })
}
el('logout').onclick=()=>run(async()=>{ await api('logout'); location.reload() })
el('more').onclick=addPack
el('filter').oninput=filter
el('create').onsubmit=e=>{
  e.preventDefault()
  const form=e.currentTarget
  run(async()=>{
    const {title,group,description,photo}=Object.fromEntries(new FormData(form))
    const packs=Array.from(el('packs').children,row=>{
      const [label,price]=row.querySelectorAll('input')
      return {label:label.value,paise:paise(price)}
    })
    const product={title,group,description,packs}
    if (photo.size>1500000) throw Error('Choose an image under 1.5 MB.')
    if (photo.size) product.photo=await new Promise((resolve,reject)=>{
      const reader=new FileReader()
      reader.onload=()=>resolve(reader.result)
      reader.onerror=()=>reject(Error('Image could not be read'))
      reader.readAsDataURL(photo)
    })
    await api('add',{product})
    form.reset()
    el('packs').replaceChildren()
    addPack()
    el('new').open=false
    el('filter').value=''
    await load()
    return title+' published.'
  })
}
addPack()
run(async()=>{try { await load() } catch(e) { if(login.hidden) throw e } })
