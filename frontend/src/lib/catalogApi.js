import api from '@/lib/api'

export async function fetchConfig() {
  const { data } = await api.get('/storefront-config')
  return data.data
}

export async function fetchCategories(home = false) {
  const { data } = await api.get('/categories', { params: home ? { home: '1' } : {} })
  return data.data
}

export async function fetchProducts(params = {}) {
  const { data } = await api.get('/products', { params })
  return data
}

export async function fetchProduct(slug) {
  const { data } = await api.get(`/products/${slug}`)
  return data.data
}

export async function fetchTestimonials() {
  const { data } = await api.get('/testimonials')
  return data.data
}

export async function fetchBanners(placement) {
  const { data } = await api.get('/banners', { params: { placement } })
  return data.data
}

export async function fetchBlog() {
  const { data } = await api.get('/blog')
  return data.data
}

export async function fetchBlogPost(slug) {
  const { data } = await api.get(`/blog/${slug}`)
  return data.data
}

export async function fetchCropGuides() {
  const { data } = await api.get('/crop-guide')
  return data.data
}

export async function fetchCropGuide(slug) {
  const { data } = await api.get(`/crop-guide/${slug}`)
  return data.data
}

export async function fetchLandingPage() {
  const { data } = await api.get('/landing-page')
  return data.data
}

export async function fetchActiveOffers() {
  const { data } = await api.get('/active-offers')
  return data.data
}

export async function fetchProductReviews(slug) {
  const { data } = await api.get(`/reviews/products/${slug}/reviews`)
  return data.data
}

export async function submitProductReview(payload) {
  const { data } = await api.post('/reviews', payload)
  return data.data
}
