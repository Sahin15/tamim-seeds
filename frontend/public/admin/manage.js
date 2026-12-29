const el = id => document.getElementById(id)
const login = el('login'), editor = el('editor'), notice = el('notice')
let version
let editing, previewURL
let items=[]
function relatedChoices(ids=[]) {
  const container=el('related')
  container.replaceChildren()
  for(let i=0;i<3;i++){
    const label=document.createElement('label'), select=document.createElement('select')
    label.textContent='Product '+(i+1)
    select.name='related'
    select.add(new Option('None',''))
    for(const p of items) if(p.slug!==editing?.slug) select.add(new Option(p.title,p.slug))
    select.value=ids[i] || ''
    if(select.selectedIndex<0) select.value=''
    label.append(select)
    container.append(label)
  }
  function refresh(){
    const selected=new FormData(create).getAll('related')
    for(const select of container.querySelectorAll('select'))
      for(const option of select.options) option.disabled=!!option.value && option.value!==select.value && selected.includes(option.value)
  }
  container.onchange=refresh
  refresh()
}
const create = el('create')
const fallback = item => item.slug.startsWith('new-') ? '/tamim-seeds.jpg' : '/crops/'+item.slug+'.jpg'
const photoURL = item => item.image ? '/.netlify/functions/catalog?image='+(item.imageKey || item.slug) : fallback(item)
function preview() {
  if (previewURL) URL.revokeObjectURL(previewURL)
  const file = create.elements.photo.files[0]
  previewURL = file && URL.createObjectURL(file)
  el('preview').hidden = !file && !editing
  if (!el('preview').hidden) el('preview').src = previewURL || (create.elements.resetPhoto.checked ? fallback(editing) : photoURL(editing))
}
create.elements.photo.onchange=()=>{ create.elements.resetPhoto.checked=false; preview() }
create.elements.resetPhoto.onchange=()=>{ create.elements.photo.value=''; preview() }
function openEditor(item) {
  editing=item
  create.reset()
  for(const field of el('guide').elements) field.value=item?.guide?.[field.name] || ''
  relatedChoices(item?.related)
  el('packs').replaceChildren()
  el('new').querySelector('summary').textContent=item ? 'Edit '+item.title : '＋ Add product'
  el('publish').textContent=item ? 'Save changes' : 'Publish product'
  el('reset-wrap').hidden=!item?.image
  if (item) {
    for (const key of ['title','group','description']) create.elements[key].value=item[key]
    item.packs.forEach(addPack)
  } else addPack()
  preview()
  el('new').open=!!item
  if (item) {
    el('new').scrollIntoView()
    create.elements.title.focus({preventScroll:true})
  }
}
el('cancel').onclick=()=>openEditor(null)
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
function addPack(pack) {
  const row = document.createElement('div')
  row.className = 'row'
  row.append(field('Pack size','text',pack?.label),field('Price (₹)','number',pack ? pack.paise/100 : ''))
  {
    const remove=document.createElement('button')
    remove.type='button'
    remove.textContent='Remove'
    remove.onclick=()=>{
      if (el('packs').childElementCount===1) return alert('Keep at least one pack size.')
      row.remove(); el('more').hidden=false
    }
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
  items=data.items
  relatedChoices(new FormData(create).getAll('related'))
  el('list').replaceChildren()
  for (const item of data.items) {
    const form=document.createElement('form')
    const heading=document.createElement('h2'), fields=document.createElement('div'), save=document.createElement('button')
    heading.textContent=item.title
    fields.className='row'
    for (const pack of item.packs) fields.append(field(pack.label+' (₹)','number',pack.paise/100))
    save.textContent='Save prices'
    const identity=document.createElement('div'), thumb=document.createElement('img')
    thumb.alt=''
    thumb.src=photoURL(item)
    thumb.loading='lazy'
    identity.append(thumb,heading)
    const actions=document.createElement('div'), edit=document.createElement('button'), del=document.createElement('button')
    actions.className='actions'
    edit.type=del.type='button'
    edit.textContent='Edit'
    edit.className='gold'
    edit.onclick=()=>openEditor(item)
    del.textContent='Delete'
    del.className='danger'
    del.onclick=()=>{
      if (!confirm('Delete “'+item.title+'” and all its pack sizes from the store? This cannot be undone in the portal.')) return
      run(async()=>{
        await api('delete',{slug:item.slug})
        if (editing?.slug===item.slug) openEditor(null)
        await load()
        return item.title+' deleted.'
      })
    }
    actions.append(save,edit,del)
    form.append(identity,fields,actions)
    form.onsubmit=event=>{
      event.preventDefault()
      run(async()=>{
        if (editing?.slug===item.slug) throw Error('Use Save changes in the open editor or cancel the edit first.')
        const values=Array.from(fields.querySelectorAll('input'),paise)
        await api('prices',{slug:item.slug,values})
        item.packs.forEach((pack,i)=>{pack.paise=values[i]})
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
el('more').onclick=()=>addPack()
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
    const product={title,group,description,packs,resetPhoto:form.elements.resetPhoto.checked}
    product.guide=Object.fromEntries(Array.from(el('guide').elements,f=>[f.name,f.value.trim()]))
    product.related=new FormData(form).getAll('related').filter(Boolean)
    if (photo.size>1500000) throw Error('Choose an image under 1.5 MB.')
    if (photo.size) product.photo=await new Promise((resolve,reject)=>{
      const reader=new FileReader()
      reader.onload=()=>resolve(reader.result)
      reader.onerror=()=>reject(Error('Image could not be read'))
      reader.readAsDataURL(photo)
    })
    const action=editing?'edit':'add'
    await api(action,{product,slug:editing?.slug})
    openEditor(null)
    el('filter').value=''
    await load()
    return title+(action==='edit'?' updated.':' published.')
  })
}
addPack()
run(async()=>{try { await load() } catch(e) { if(login.hidden) throw e } })
