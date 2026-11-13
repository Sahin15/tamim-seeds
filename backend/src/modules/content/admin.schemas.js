import { z } from 'zod'

const paise = z.number().int().min(0)
const isoDate = z.union([z.string().datetime(), z.date()])

export const blogSchema = z.object({
  title: z.string().min(2).max(200),
  slug: z.string().min(2).max(200).optional(),
  excerpt: z.string().max(500).optional(),
  body: z.string().max(50_000).optional(),
  coverUrl: z.string().max(500).optional(),
  isPublished: z.boolean().optional(),
  publishedAt: isoDate.optional(),
})

export const cropGuideSchema = blogSchema.extend({
  cropType: z.string().max(80).optional(),
})

export const testimonialSchema = z.object({
  name: z.string().min(2).max(80),
  location: z.string().max(120).optional(),
  quote: z.string().min(5).max(1000),
  photoUrl: z.string().max(500).optional(),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
})

export const bannerSchema = z.object({
  title: z.string().min(2).max(200),
  subtitle: z.string().max(500).optional(),
  image: z
    .object({ url: z.string().min(1).max(500), alt: z.string().max(200).optional() })
    .optional(),
  href: z.string().max(500).optional(),
  cta: z.string().max(80).optional(),
  placement: z.enum(['home_hero', 'home_mid', 'category_strip']).optional(),
  sortOrder: z.number().int().optional(),
  startsAt: isoDate.optional(),
  endsAt: isoDate.optional(),
  isActive: z.boolean().optional(),
})

// usedCount is deliberately absent: it is derived from real redemptions and
// must never be settable from the admin client.
const couponBase = z.object({
  code: z.string().min(2).max(40),
  type: z.enum(['percentage', 'fixed']),
  value: z.number().positive(),
  minSubtotalPaise: paise.optional(),
  maxDiscountPaise: paise.positive().optional(),
  startsAt: isoDate.optional(),
  endsAt: isoDate.optional(),
  usageLimit: z.number().int().positive().optional(),
  perUserLimit: z.number().int().positive().optional(),
  productIds: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
})

const percentageWithinRange = (v) =>
  v.type !== 'percentage' || v.value == null || v.value <= 100
const percentageError = {
  message: 'Percentage discount cannot exceed 100',
  path: ['value'],
}

export const couponSchema = couponBase.refine(percentageWithinRange, percentageError)
export const couponUpdateSchema = couponBase.partial().refine(percentageWithinRange, percentageError)

export const contactMessageSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  phone: z.string().max(20).optional(),
  subject: z.string().max(200).optional(),
  message: z.string().min(5).max(5000),
})

export const settingsSchema = z.object({
  storeName: z.string().min(2).max(120).optional(),
  legalName: z.string().max(120).optional(),
  tagline: z.string().max(200).optional(),
  slogan: z.string().max(200).optional(),
  supportEmail: z.string().email().optional(),
  supportPhone: z.string().max(20).optional(),
  gstin: z.string().max(20).optional(),
  defaultHsn: z.string().max(20).optional(),
  defaultGstRateBps: z.number().int().min(0).max(10_000).optional(),
  address: z
    .object({
      line1: z.string().max(200).optional(),
      city: z.string().max(80).optional(),
      state: z.string().max(80).optional(),
      pincode: z.string().max(10).optional(),
    })
    .optional(),
  shipping: z
    .object({
      freeAbovePaise: paise.optional(),
      defaultPaise: paise.optional(),
      unknownPolicy: z.enum(['allow', 'deny']).optional(),
      unknownZone: z.enum(['local', 'metro', 'regional', 'rest', 'ne_jk']).optional(),
      unknownEtdDays: z.number().int().min(1).max(30).optional(),
      unknownCod: z.boolean().optional(),
      codEnabled: z.boolean().optional(),
      codMaxPaise: paise.optional(),
      codFeePaise: paise.optional(),
      codFeeBps: z.number().int().min(0).max(10_000).optional(),
    })
    .optional(),
  homepageStats: z
    .object({
      farmers: z.string().max(20).optional(),
      products: z.string().max(20).optional(),
      states: z.string().max(20).optional(),
      satisfaction: z.string().max(20).optional(),
    })
    .optional(),
  hero: z
    .object({
      title: z.string().max(200).optional(),
      subtitle: z.string().max(500).optional(),
      imageUrl: z.string().max(500).optional(),
    })
    .optional(),
  social: z
    .object({
      whatsapp: z.string().max(200).optional(),
      instagram: z.string().max(200).optional(),
      facebook: z.string().max(200).optional(),
      youtube: z.string().max(200).optional(),
    })
    .optional(),
  farmerSupportHtml: z.string().max(20_000).optional(),
  aboutHtml: z.string().max(20_000).optional(),
  maintenanceMode: z.boolean().optional(),
})

export const productUpdateSchema = z.object({
  name: z.string().min(2).max(200).optional(),
  slug: z.string().min(2).max(200).optional(),
  categoryId: z.string().optional(),
  cropType: z.string().max(80).optional(),
  seedVariety: z.string().max(120).optional(),
  shortDescription: z.string().max(500).optional(),
  description: z.string().max(20_000).optional(),
  attributeLine: z.string().max(200).optional(),
  specifications: z.array(z.object({ key: z.string(), value: z.string() })).optional(),
  images: z
    .array(
      z.object({
        url: z.string().min(1).max(500),
        alt: z.string().max(200).optional(),
        sortOrder: z.number().int().optional(),
        isPrimary: z.boolean().optional(),
      }),
    )
    .optional(),
  badges: z.array(z.enum(['bestseller', 'popular', 'new'])).optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  seo: z
    .object({
      title: z.string().max(200).optional(),
      description: z.string().max(500).optional(),
    })
    .optional(),
})

export const variantUpdateSchema = z.object({
  sku: z.string().min(1).max(60).optional(),
  packLabel: z.string().min(1).max(60).optional(),
  packQty: z.number().positive().optional(),
  packUnit: z.enum(['g', 'kg', 'seeds', 'packet']).optional(),
  weightGrams: z.number().min(0).optional(),
  pricePaise: paise.positive().optional(),
  compareAtPaise: paise.positive().optional(),
  minOrderQty: z.number().int().positive().optional(),
  maxOrderQty: z.number().int().positive().optional(),
  isActive: z.boolean().optional(),
})
