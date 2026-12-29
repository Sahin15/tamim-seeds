const site = 'https://tamimseeds.com'
const brand = 'Tamim Seeds'
const organization = {
  '@type':'Organization', '@id':site+'/#organization', name:brand,
  url:site+'/', logo:site+'/tamim-seeds.jpg', telephone:'+916294478219',
  founder:{'@type':'Person',name:'Nur Hasan Mondal',url:site+'/our-story/'},
  parentOrganization:{'@type':'Organization',name:'Nur International'},
}
const escape = s => s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export const indexable = path => !['/cart/','/product/','/photo-credits/'].includes(path)

export function searchMeta(path, pages, products) {
  const [name, description] = pages[path]
  const title = path==='/' ? name : name+' | '+brand
  const url=site+path
  const item=products.find(p=>p.url===path)
  const image=site+(item ? '/crops/'+item.slug+'.jpg' : '/tamim-seeds.jpg')
  const graph=[]
  if(path==='/') graph.push(organization,{
    '@type':'WebSite','@id':site+'/#website',name:brand,url,inLanguage:'en-IN',
    publisher:{'@id':organization['@id']},
  })
  if(item) graph.push({
    '@type':'Product','@id':url+'#product',name:item.title,url,image,
    description:item.description,brand:{'@type':'Brand',name:brand},
    category:pages['/category/'+item.group+'/'][0],
  })
  if(path!=='/' && indexable(path)){
    const trail=['/']
    if(item || path.startsWith('/category/')) trail.push('/shop/')
    if(item) trail.push('/category/'+item.group+'/')
    if(path.startsWith('/shop/') && path!=='/shop/') trail.push('/crop-guide/')
    trail.push(path)
    graph.push({'@type':'BreadcrumbList',itemListElement:trail.map((p,i)=>({
      '@type':'ListItem',position:i+1,item:site+p,name:i===0?brand:pages[p][0],
    }))})
  }
  const social={'og:site_name':brand,'og:type':'website','og:title':title,'og:description':description,
    'og:url':url,'og:image':image,'og:image:alt':item?.title || brand,'og:locale':'en_IN'}
  return [
    '<title>'+escape(title)+'</title>',
    '<meta name="description" content="'+escape(description)+'">',
    '<meta name="robots" content="'+(indexable(path)?'index,follow,max-image-preview:large':'noindex,follow')+'">',
    '<link rel="canonical" href="'+url+'">',
    ...Object.entries(social).map(([property,value])=>'<meta property="'+property+'" content="'+escape(value)+'">'),
    '<meta name="twitter:card" content="summary_large_image">',
    graph.length ? '<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@graph':graph}).replaceAll('<','\\u003c')+'</script>' : '',
  ].join('\n')
}
