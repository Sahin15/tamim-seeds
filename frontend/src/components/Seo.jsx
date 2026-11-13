import { Helmet } from 'react-helmet-async'

export function Seo({ title, description }) {
  const fullTitle = title ? `${title} · Tamim Seeds` : 'Tamim Seeds · Nur International'
  const desc =
    description ||
    'Premium agricultural seeds from Nur International. Good seeds for a good harvest.'
  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={desc} />
    </Helmet>
  )
}
