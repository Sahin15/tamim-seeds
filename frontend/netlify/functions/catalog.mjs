import { getStore } from '@netlify/blobs'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import base from '../base-catalog.json' with { type: 'json' }
import verifier from '../verifier.json' with { type: 'json' }

const digest = value => createHash('sha256').update(value).digest()
const cookie = (value, age) => '__Host-tamim=' + value + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + age
const reply = (data, status = 200, headers = {}) => Response.json(data, {
  status, headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
})
const fail = (error, status) => reply({error}, status)
const text = max => z.string().trim().min(1).max(max)
const price = z.number().int().positive().max(100000000)
const product = z.object({
  guide: z.object({
    season:z.string().trim().max(120), harvest:z.string().trim().max(120), method:z.string().trim().max(120),
    sow:z.string().trim().max(1000), care:z.string().trim().max(1000), pick:z.string().trim().max(1000),
  }).optional(),
  related:z.array(text(100)).max(3).optional(),
  title: text(75), description: text(500),
  group: z.enum(['vegetables','herbs','fruits','flowers','field','kits']),
  packs: z.array(z.object({label: text(24), paise: price})).min(1).max(8),
  photo: z.string().max(2100000).regex(/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/]+=*$/).optional(),
  resetPhoto: z.boolean().optional(),
})
const current = async store => {
  const entry = await store.getWithMetadata('products', {type:'json'})
  const state = entry?.data || {added:[], prices:{}, version:0}
  state.deleted ??= []
  const replaced = new Set([...state.deleted,...state.added.map(p=>p.slug)])
  const active = [...state.added,...base.filter(p=>!replaced.has(p.slug))]
  const ids = new Set(active.map(p=>p.slug))
  const items = active.map(p => {
    const original = base.find(b=>b.slug===p.slug)
    return {...p,
      guide:p.guide ?? (original?.title===p.title ? original.guide : null),
      related:(p.related ?? original?.related ?? []).filter(id=>ids.has(id) && id!==p.slug),
      packs:p.packs.map(pack => ({...pack, paise:state.prices[pack.id] ?? pack.paise})),
    }
  })
  return {state, items, etag:entry?.etag}
}

export async function handle(req, store) {
  const image = new URL(req.url).searchParams.get('image')
  if (req.method === 'GET' && image) {
    if (!/^new-[a-f0-9]{16}$/.test(image)) return fail('Unknown image',404)
    const file = await store.getWithMetadata('photos/'+image,{type:'arrayBuffer'})
    if (!file) return fail('Missing image',404)
    return new Response(file.data,{headers:{'Content-Type':file.metadata.mime,'X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=31536000, immutable'}})
  }
  if (req.method === 'GET') {
    const {items,state} = await current(store)
    return reply({items,version:state.version})
  }
  if (req.method !== 'POST') return fail('Method not allowed',405)
  if (req.headers.get('origin') !== 'https://tamimseeds.com' || req.headers.get('content-type') !== 'application/json') return fail('Open the admin page on tamimseeds.com',403)
  const body = await req.json().catch(()=>null)
  if (!body?.action) return fail('Invalid request',400)
  if (body.action === 'login') {
    if (body.username !== 'admin' || typeof body.password !== 'string' ||
        !timingSafeEqual(digest(body.password),Buffer.from(verifier.digest,'hex'))) return fail('Invalid login',401)
    const token = randomBytes(32).toString('hex')
    await store.setJSON('session',{hash:digest(token).toString('hex'), expires: Date.now()+3600000})
    return reply({ok:true},200,{'Set-Cookie':cookie(token,3600)})
  }
  const token = req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-tamim=([a-f0-9]{64})(?:;|$)/)?.[1]
  const session = token && await store.get('session',{type:'json'})
  if (!session || session.expires <= Date.now() || !timingSafeEqual(digest(token),Buffer.from(session.hash,'hex'))) return fail('Sign in to manage products.',401)
  if (body.action === 'logout') {
    await store.delete('session')
    return reply({ok:true},200,{'Set-Cookie':cookie('',0)})
  }
  const {state,items,etag} = await current(store)
  if (body.action === 'session') return reply({items,version:state.version})
  const conflict = () => fail('The catalog changed. Reload before saving.',409)
  if (body.version !== state.version) return conflict()
  const item = items.find(p => p.slug === body.slug)
  if (['edit','delete'].includes(body.action) && !item) return fail('Product not found',404)
  if (body.action === 'delete') {
    state.added = state.added.filter(p => p.slug !== item.slug)
    if (base.some(p=>p.slug===item.slug)) state.deleted.push(item.slug)
    for (const pack of item.packs) delete state.prices[pack.id]
  } else if (body.action === 'prices') {
    const values = z.array(price).safeParse(body.values)
    if (!item || !values.success || values.data.length !== item.packs.length) return fail('Invalid prices',400)
    item.packs.forEach((pack,i)=> {state.prices[pack.id] = values.data[i]})
  } else if (body.action === 'add' || body.action === 'edit') {
    const result = product.safeParse(body.product)
    if (!result.success) return fail('Check product details, growing guide, related products and pack prices.',400)
    const {photo,packs,resetPhoto,...fields} = result.data
    const previous = body.action === 'edit' ? item : null
    fields.guide ??= previous?.guide ?? undefined
    fields.related ??= previous?.related ?? []
    if (new Set(fields.related).size!==fields.related.length ||
        fields.related.some(id=>id===previous?.slug || !items.some(p=>p.slug===id)))
      return fail('Choose up to three distinct, available products other than this one.',400)
    if (items.some(p=>p!==previous && p.title.toLowerCase()===fields.title.toLowerCase())) return fail('A product with this name already exists.',400)
    if (new Set(packs.map(p=>p.label.toLowerCase())).size !== packs.length) return fail('Use distinct pack sizes.',400)
    const slug = previous?.slug ?? 'new-'+randomBytes(8).toString('hex')
    let imageKey = resetPhoto ? null : previous?.imageKey || (previous?.image ? slug : null)
    if (photo) {
      const bytes = Buffer.from(photo.split(',')[1],'base64')
      const mime = photo.slice(5,photo.indexOf(';'))
      if (bytes.length > 1500000) return fail('Image exceeds 1.5 MB.',400)
      const signature = bytes.subarray(0,12).toString('hex')
      if (!(mime==='image/jpeg' && signature.startsWith('ffd8ff') ||
            mime==='image/png' && signature.startsWith('89504e470d0a1a0a') ||
            mime==='image/webp' && /^52494646.{8}57454250/.test(signature))) return fail('Invalid image file.',400)
      imageKey = 'new-'+randomBytes(8).toString('hex')
      await store.set('photos/'+imageKey,bytes,{metadata:{mime}})
    }
    for (const pack of previous?.packs ?? []) delete state.prices[pack.id]
    const updated = {...fields,slug,imageKey,image:!!imageKey,edited:true,
      packs:packs.map(p=>({
        ...p,
        // Reuse a saved cart entry only if it still represents the same size.
        id:previous?.packs.find(old=>old.label===p.label)?.id ?? slug+':'+randomBytes(8).toString('hex'),
      }))}
    state.added = [updated,...state.added.filter(p=>p.slug!==slug)]
  } else return fail('Invalid action',400)
  state.version++
  const saved = await store.setJSON('products', state, etag ? {onlyIfMatch:etag} : {onlyIfNew:true})
  return saved.modified ? reply({ok:true}) : conflict()
}

export default async req => {
  try {
    return await handle(req,getStore({name:'tamim-catalog',consistency:'strong'}))
  } catch {
    return fail('Catalog temporarily unavailable. Please retry.',503)
  }
}
