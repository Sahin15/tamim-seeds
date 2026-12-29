import { mkdir, readFile, writeFile, access } from 'node:fs/promises'
import { createServer } from 'vite'
import { renderToStaticMarkup } from 'react-dom/server'
import { buildPackets } from './packets.mjs'

const out = 'dist-static'
const shell = await readFile(out + '/index.html', 'utf8')
const vite = await createServer({ configFile: false, appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
  esbuild: { jsx: 'automatic' }, server: { middlewareMode: true, hmr: false, watch: null } })
try {
  const { pages, render } = await vite.ssrLoadModule('/src/catalog.jsx')
  const { products, options, defaults } = await vite.ssrLoadModule('/src/products.jsx')
  await writeFile('netlify/base-catalog.json', JSON.stringify(products.map(({slug, title, group, description}) =>
    ({ slug, title, group, description, packs: options(slug), ...defaults(slug) }))))
  await buildPackets(products, out)
  const urls = Object.keys(pages)
  for (const path of urls) {
    const [title, description] = pages[path]
    const content = renderToStaticMarkup(render(path))
    if ((content.match(/<h1\b/g) || []).length !== 1) throw Error('Check heading ' + path)
    for (const [, href] of content.matchAll(/href="(\/[^"]*)"/g)) {
      if (href.endsWith('.svg')) await access(out + href)
      else if (!pages[href.split('#')[0]]) throw Error('Missing page ' + href)
    }
    for (const [, src] of content.matchAll(/src="(\/[^"]*)"/g)) await access(out + src)
    const html = shell.replace('type="image/svg+xml" href="/favicon.svg"', 'type="image/jpeg" href="/tamim-seeds.jpg"')
      .replace(/<title>.*?<\/title>/, '<title>' + title + ' | Tamim Seeds</title>')
      .replace(/<meta\s+name="description"[^>]+>/, '<meta name="description" content="' + description + '" />')
      .replace('</head>', '<meta name="theme-color" content="#1b4332"/><link rel="stylesheet" href="/mobile.css?v=10"/><link rel="stylesheet" href="/market.css"/><link rel="canonical" href="https://tamimseeds.com' + path + '" /><script type="module" src="/storefront.js?v=10"></script></head>')
      .replace('<div id="root"></div>', () => '<div id="root">' + content + '</div>')
    await mkdir(out + path, { recursive: true })
    await writeFile(out + path + 'index.html', html)
  }
  await writeFile(out + '/sitemap.xml', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    urls.map(p => '<url><loc>https://tamimseeds.com' + p + '</loc></url>').join('') + '</urlset>')
  console.log('Verified and rendered', urls.length, 'pages')
} finally {
  await vite.close()
}
