import { mkdir, readFile, writeFile } from 'node:fs/promises'

const ranges = {
  vegetables: ['Vegetable seeds', '#123f30', '#f3b748'],
  herbs: ['Herbs & greens', '#184933', '#c9dc75'],
  fruits: ['Melon seeds', '#73273c', '#ffbe8c'],
  flowers: ['Flower seeds', '#512848', '#f8ca62'],
  field: ['Field seeds', '#553717', '#f9d275'],
  kits: ['Garden collection', '#10474a', '#b6dcc3'],
}
const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
const jpeg = async path => 'data:image/jpeg;base64,' + await readFile(path, 'base64')

export async function buildPackets(products, out) {
  const logo = await jpeg(out + '/tamim-seeds.jpg')
  const credits = JSON.parse(await readFile('src/photo-credits.json', 'utf8'))
  await mkdir(out + '/packets', { recursive: true })
  for (const { name, slug, group } of products) {
    const [range, ink, accent] = ranges[group]
    const photo = await jpeg(out + '/crops/' + slug + '.jpg')
    const c = credits[slug]
    const lines = group !== 'kits' ? [name] : slug === 'kitchen-garden-kit'
      ? ['Kitchen Garden', 'Kit'] : ['Herb & Salad', 'Balcony Kit']
    const size = lines.length > 1 ? 53 : Math.min(88, Math.floor(840 / name.length))
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="600" height="900" viewBox="0 0 600 900">
  <title>Tamim Seeds • ${escape(name)}</title>
  <desc>Packet front design. Photograph by ${escape(c.author)}. ${escape(c.source)}. Framed to fit. ${c.license} ${c.licenseUrl || ''}</desc>
  <defs>
    <linearGradient id="edge">
      <stop stop-color="#000" stop-opacity=".23"/><stop offset=".018" stop-color="#fff" stop-opacity=".3"/>
      <stop offset=".06" stop-color="#fff" stop-opacity="0"/><stop offset=".92" stop-color="#fff" stop-opacity="0"/>
      <stop offset=".975" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity=".25"/>
    </linearGradient>
    <pattern id="seal" width="7" height="8" patternUnits="userSpaceOnUse">
      <rect width="7" height="8" fill="${ink}"/><path d="M2 0V8" stroke="white" opacity=".2" stroke-width="2"/>
    </pattern>
  </defs>
  <rect width="600" height="900" fill="${ink}"/>
  <image xlink:href="${photo}" x="0" y="165" width="600" height="485" preserveAspectRatio="xMidYMid slice"/>
  <path d="M0 0H600V167Q300 300 0 167Z" fill="white" stroke="${accent}" stroke-width="7"/>
  <image xlink:href="${logo}" x="124" y="24" width="352" height="194"/>
  <path d="M0 627Q300 555 600 627V880H0Z" fill="${ink}"/>
  <path d="M0 627Q300 555 600 627" stroke="${accent}" stroke-width="7" fill="none"/>
  <g text-anchor="middle" font-family="Arial, sans-serif">
    <text x="300" y="653" fill="${accent}" font-size="21" font-weight="bold" letter-spacing="4">${escape(range.toUpperCase())}</text>
    ${lines.map((s,i) => `<text x="300" y="${lines.length === 1 ? 756 : 717 + i*56}" font-family="Georgia, serif" font-weight="bold" font-size="${size}" fill="white">${escape(s)}</text>`).join('')}
    <path d="M237 798H363" stroke="${accent}" stroke-width="3"/>
    <text x="300" y="844" fill="white" font-size="20" letter-spacing="3">TAMIMSEEDS.COM</text>
  </g>
  <path d="M0 0H600V24H0ZM0 876H600V900H0Z" fill="url(#seal)"/>
  <rect width="600" height="900" fill="url(#edge)"/>
</svg>`
    await writeFile(out + '/packets/' + slug + '.svg', svg)
  }
}
