import 'dotenv/config'
import { connectDb } from '../config/db.js'
import { env } from '../config/env.js'
import { ROLES } from '../config/constants.js'
import { User } from '../modules/users/user.model.js'
import { Category } from '../modules/categories/category.model.js'
import { Product } from '../modules/products/product.model.js'
import { ProductVariant } from '../modules/products/variant.model.js'
import { Inventory } from '../modules/inventory/inventory.model.js'
import { StoreSettings } from '../modules/settings/settings.model.js'
import { Banner } from '../modules/banners/banner.model.js'
import { Testimonial } from '../modules/content/testimonial.model.js'
import { BlogPost } from '../modules/content/blog.model.js'
import { CropGuide } from '../modules/content/cropGuide.model.js'
import { Coupon } from '../modules/coupons/coupon.model.js'
import { LandingPage } from '../modules/landing/landing.model.js'
import { Serviceability } from '../modules/shipping/serviceability.model.js'
import { SEED_PINCODES } from '../modules/shipping/pincodes.seed.js'
import { Order } from '../modules/orders/order.model.js'
import { Review } from '../modules/reviews/review.model.js'

/**
 * Demo assets are stored as origin-relative paths so they resolve against
 * whichever host serves the app. The files are mirrored in backend/public/demo
 * and frontend/public/demo.
 */
const demoBase = (process.env.MEDIA_BASE_URL || '') + '/demo'
const images = {
  tomato: `${demoBase}/tomato.jpg`,
  chilli: `${demoBase}/chilli.jpg`,
  okra: `${demoBase}/okra.jpg`,
  brinjal: `${demoBase}/brinjal.jpg`,
  cucumber: `${demoBase}/cucumber.jpg`,
  flower: `${demoBase}/flower.jpg`,
  herb: `${demoBase}/herb.jpg`,
  fruit: `${demoBase}/fruit.jpg`,
  field: `${demoBase}/field.jpg`,
  hybrid: `${demoBase}/hybrid.jpg`,
  farmer: `${demoBase}/farmer1.jpg`,
  farmer2: `${demoBase}/farmer2.jpg`,
  hero: `${demoBase}/hero.jpg`,
  mid: `${demoBase}/mid-banner.jpg`,
  promo: `${demoBase}/promo.jpg`,
}

async function upsertProduct(data, variants) {
  let product = await Product.findOne({ slug: data.slug })
  if (!product) product = await Product.create(data)
  else {
    Object.assign(product, data)
    await product.save()
  }
  for (const v of variants) {
    const weightGrams =
      v.weightGrams ??
      (v.packUnit === 'g' ? v.packQty : v.packUnit === 'kg' ? v.packQty * 1000 : 50)
    const { onHand, ...fields } = v
    let variant = await ProductVariant.findOne({ sku: v.sku })
    if (!variant) {
      variant = await ProductVariant.create({ ...fields, weightGrams, productId: product._id })
      await Inventory.create({ variantId: variant._id, onHand: onHand ?? 100 })
    } else {
      Object.assign(variant, { ...fields, weightGrams, productId: product._id })
      await variant.save()
      await Inventory.findOneAndUpdate(
        { variantId: variant._id },
        { onHand: onHand ?? 100 },
        { upsert: true },
      )
    }
  }
  return product
}

export async function runSeed({ silent = false } = {}) {
  const passwordHash = await User.hashPassword(env.ADMIN_PASSWORD)
  await User.findOneAndUpdate(
    { email: env.ADMIN_EMAIL.toLowerCase() },
    {
      name: env.ADMIN_NAME,
      email: env.ADMIN_EMAIL.toLowerCase(),
      passwordHash,
      role: ROLES.ADMIN,
      status: 'active',
    },
    { upsert: true, new: true },
  )

  await StoreSettings.findOneAndUpdate(
    { key: 'default' },
    {
      key: 'default',
      storeName: 'Tamim Seeds',
      legalName: 'Nur International',
      hero: {
        title: 'Good Seeds for a Good Harvest',
        subtitle:
          'High quality seeds for healthier crops, higher yields and a greener tomorrow.',
        imageUrl: images.hero,
      },
    },
    { upsert: true },
  )

  for (const row of SEED_PINCODES) {
    await Serviceability.updateOne({ pincode: row.pincode }, { $set: row }, { upsert: true })
  }

  const catDefs = [
    { name: 'Vegetable Seeds', slug: 'vegetable-seeds', image: images.tomato, sortOrder: 1 },
    { name: 'Field Crops', slug: 'field-crops', image: images.field, sortOrder: 2 },
    { name: 'Flower Seeds', slug: 'flower-seeds', image: images.flower, sortOrder: 3 },
    { name: 'Herb Seeds', slug: 'herb-seeds', image: images.herb, sortOrder: 4 },
    { name: 'Fruit Seeds', slug: 'fruit-seeds', image: images.fruit, sortOrder: 5 },
    { name: 'Hybrid Seeds', slug: 'hybrid-seeds', image: images.hybrid, sortOrder: 6 },
    { name: 'Leafy Greens', slug: 'leafy-greens', image: images.cucumber, sortOrder: 7 },
    { name: 'Kitchen Garden Kits', slug: 'kitchen-garden-kits', image: images.promo, sortOrder: 8 },
  ]

  const cats = {}
  for (const c of catDefs) {
    const doc = await Category.findOneAndUpdate(
      { slug: c.slug },
      {
        name: c.name,
        slug: c.slug,
        description: `${c.name} from Tamim Seeds`,
        image: { url: c.image, alt: c.name },
        sortOrder: c.sortOrder,
        showOnHome: true,
        isActive: true,
      },
      { upsert: true, new: true },
    )
    cats[c.slug] = doc
  }

  const tomatoProd = await upsertProduct(
    {
      name: 'Tamim Hybrid Tomato',
      slug: 'tamim-hybrid-tomato',
      categoryId: cats['vegetable-seeds']._id,
      cropType: 'Tomato',
      seedVariety: 'Hybrid TH-42',
      shortDescription: 'High yield tomato hybrid for open field and polyhouse.',
      attributeLine: 'High yield • Disease resistant',
      description:
        'TH-42 delivers firm fruits with uniform ripening and strong plant vigour for Indian conditions.',
      specifications: [
        { key: 'Germination', value: '≥ 85%' },
        { key: 'Purity', value: '≥ 98%' },
        { key: 'Maturity', value: '70–75 days' },
        { key: 'Season', value: 'Kharif / Rabi' },
      ],
      images: [{ url: images.tomato, alt: 'Tomato', isPrimary: true }],
      badges: ['bestseller'],
      isFeatured: true,
      isActive: true,
      publishedAt: new Date(),
    },
    [
      { sku: 'TS-TOM-10', packLabel: '10 g', packQty: 10, packUnit: 'g', pricePaise: 12000, compareAtPaise: 15000, onHand: 200 },
      { sku: 'TS-TOM-50', packLabel: '50 g', packQty: 50, packUnit: 'g', pricePaise: 48000, compareAtPaise: 55000, onHand: 80 },
    ],
  )

  const chilliProd = await upsertProduct(
    {
      name: 'Tamim Chilli Hybrid CH-9',
      slug: 'tamim-chilli-hybrid-ch-9',
      categoryId: cats['hybrid-seeds']._id,
      cropType: 'Chilli',
      seedVariety: 'CH-9',
      shortDescription: 'High pungency chilli with continuous picking.',
      attributeLine: 'High pungency • Long harvest',
      description: 'CH-9 is bred for commercial chilli belts with strong plant stand.',
      specifications: [
        { key: 'Germination', value: '≥ 80%' },
        { key: 'Maturity', value: '75–80 days' },
        { key: 'Season', value: 'Kharif / Summer' },
      ],
      images: [{ url: images.chilli, alt: 'Chilli', isPrimary: true }],
      badges: ['popular'],
      isFeatured: true,
      isActive: true,
      publishedAt: new Date(),
    },
    [
      { sku: 'TS-CHI-10', packLabel: '10 g', packQty: 10, packUnit: 'g', pricePaise: 15900, compareAtPaise: 18900, onHand: 120 },
      { sku: 'TS-CHI-50', packLabel: '50 g', packQty: 50, packUnit: 'g', pricePaise: 69900, compareAtPaise: 79900, onHand: 45 },
    ],
  )

  const cucumberProd = await upsertProduct(
    {
      name: 'Tamim Cucumber CU-3',
      slug: 'tamim-cucumber-cu-3',
      categoryId: cats['vegetable-seeds']._id,
      cropType: 'Cucumber',
      seedVariety: 'CU-3',
      shortDescription: 'Crisp salad cucumber with early harvest.',
      attributeLine: 'Early harvest • Crisp fruits',
      description: 'CU-3 produces attractive fruit length for fresh markets.',
      specifications: [
        { key: 'Fruit length', value: '18–22 cm' },
        { key: 'Germination', value: '≥ 85%' },
        { key: 'Maturity', value: '45–50 days' },
      ],
      images: [{ url: images.cucumber, alt: 'Cucumber', isPrimary: true }],
      badges: ['new'],
      isFeatured: true,
      isActive: true,
      publishedAt: new Date(),
    },
    [
      { sku: 'TS-CUC-10', packLabel: '10 g', packQty: 10, packUnit: 'g', pricePaise: 9900, compareAtPaise: 12000, onHand: 90 },
      { sku: 'TS-CUC-25', packLabel: '25 g', packQty: 25, packUnit: 'g', pricePaise: 21900, compareAtPaise: 26000, onHand: 60 },
    ],
  )

  const okraProd = await upsertProduct(
    {
      name: 'Tamim Okra OK-18',
      slug: 'tamim-okra-ok-18',
      categoryId: cats['vegetable-seeds']._id,
      cropType: 'Okra',
      seedVariety: 'OK-18',
      shortDescription: 'Dark green tender pods with strong plant stand.',
      attributeLine: 'Tender pods • Strong stand',
      description: 'OK-18 is selected for uniform pod length and market appeal.',
      specifications: [
        { key: 'Pod colour', value: 'Dark green' },
        { key: 'Germination', value: '≥ 85%' },
        { key: 'Maturity', value: '45–48 days' },
      ],
      images: [{ url: images.okra, alt: 'Okra', isPrimary: true }],
      badges: ['bestseller'],
      isFeatured: true,
      isActive: true,
      publishedAt: new Date(),
    },
    [{ sku: 'TS-OKR-50', packLabel: '50 g', packQty: 50, packUnit: 'g', pricePaise: 9900, onHand: 150 }],
  )

  const brinjalProd = await upsertProduct(
    {
      name: 'Tamim Brinjal BR-7',
      slug: 'tamim-brinjal-br-7',
      categoryId: cats['vegetable-seeds']._id,
      cropType: 'Brinjal',
      seedVariety: 'BR-7',
      shortDescription: 'Glossy purple fruits with steady flowering.',
      attributeLine: 'Glossy fruits • Steady set',
      description: 'BR-7 hybrid suited for fresh markets.',
      specifications: [
        { key: 'Fruit colour', value: 'Deep purple' },
        { key: 'Germination', value: '≥ 80%' },
        { key: 'Maturity', value: '65–70 days' },
      ],
      images: [{ url: images.brinjal, alt: 'Brinjal', isPrimary: true }],
      badges: ['bestseller'],
      isFeatured: true,
      isActive: true,
      publishedAt: new Date(),
    },
    [
      { sku: 'TS-BRI-10', packLabel: '10 g', packQty: 10, packUnit: 'g', pricePaise: 12900, compareAtPaise: 14900, onHand: 70 },
      { sku: 'TS-BRI-50', packLabel: '50 g', packQty: 50, packUnit: 'g', pricePaise: 54900, compareAtPaise: 62000, onHand: 35 },
    ],
  )

  await upsertProduct(
    {
      name: 'Tamim Marigold Mix',
      slug: 'tamim-marigold-mix',
      categoryId: cats['flower-seeds']._id,
      cropType: 'Marigold',
      seedVariety: 'Mix',
      shortDescription: 'Bright marigold mix for borders and farm edges.',
      attributeLine: 'Bright blooms • Easy grow',
      description: 'A cheerful marigold mix for Indian gardens and field borders.',
      specifications: [
        { key: 'Season', value: 'Monsoon / Winter' },
        { key: 'Germination', value: '≥ 80%' },
      ],
      images: [{ url: images.flower, alt: 'Marigold', isPrimary: true }],
      badges: ['new'],
      isFeatured: true,
      isActive: true,
      publishedAt: new Date(),
    },
    [{ sku: 'TS-MAR-20', packLabel: '20 g', packQty: 20, packUnit: 'g', pricePaise: 7900, compareAtPaise: 9900, onHand: 200 }],
  )

  await upsertProduct(
    {
      name: 'Tamim Coriander Lush',
      slug: 'tamim-coriander-lush',
      categoryId: cats['herb-seeds']._id,
      cropType: 'Coriander',
      seedVariety: 'CO-Lush',
      shortDescription: 'Slow-bolting aromatic coriander leaves for multiple cuts.',
      attributeLine: 'High aroma • Slow bolting',
      description: 'Selected for lush dark green foliage, strong aroma, and repeated leaf harvests across seasons.',
      specifications: [
        { key: 'Germination', value: '≥ 80%' },
        { key: 'First cut', value: '35–40 days' },
        { key: 'Season', value: 'All seasons' },
      ],
      images: [{ url: images.herb, alt: 'Coriander', isPrimary: true }],
      badges: ['popular'],
      isFeatured: false,
      isActive: true,
      publishedAt: new Date(),
    },
    [
      { sku: 'TS-COR-50', packLabel: '50 g', packQty: 50, packUnit: 'g', pricePaise: 8500, compareAtPaise: 10500, onHand: 180 },
      { sku: 'TS-COR-250', packLabel: '250 g', packQty: 250, packUnit: 'g', pricePaise: 32000, compareAtPaise: 38000, onHand: 90 },
    ],
  )

  await upsertProduct(
    {
      name: 'Tamim Watermelon Sugar Queen',
      slug: 'tamim-watermelon-sugar-queen',
      categoryId: cats['fruit-seeds']._id,
      cropType: 'Watermelon',
      seedVariety: 'WM-SQ',
      shortDescription: 'Sweet crimson-flesh hybrid with strong transport rind.',
      attributeLine: '12%+ Brix sweetness • Early maturity',
      description: 'Oblong striped fruits with crisp deep-red flesh, high sugar content, and uniform sizing.',
      specifications: [
        { key: 'Germination', value: '≥ 85%' },
        { key: 'Maturity', value: '75–80 days' },
        { key: 'Fruit weight', value: '4–5 kg' },
      ],
      images: [{ url: images.fruit, alt: 'Watermelon', isPrimary: true }],
      badges: ['new'],
      isFeatured: true,
      isActive: true,
      publishedAt: new Date(),
    },
    [
      { sku: 'TS-WAT-25', packLabel: '25 g', packQty: 25, packUnit: 'g', pricePaise: 24900, compareAtPaise: 29900, onHand: 85 },
      { sku: 'TS-WAT-50', packLabel: '50 g', packQty: 50, packUnit: 'g', pricePaise: 45900, compareAtPaise: 54900, onHand: 40 },
    ],
  )

  await upsertProduct(
    {
      name: 'Tamim Palak All Green',
      slug: 'tamim-palak-all-green',
      categoryId: cats['leafy-greens']._id,
      cropType: 'Spinach',
      seedVariety: 'All Green',
      shortDescription: 'Tender dark-green spinach leaves with multiple cuttings.',
      attributeLine: 'Multi-cut variety • Rich iron foliage',
      description: 'Fast-growing spinach suited for winter and kitchen beds with tender, uniform leaves.',
      specifications: [
        { key: 'Germination', value: '≥ 85%' },
        { key: 'First cutting', value: '30–35 days' },
        { key: 'Season', value: 'Rabi / Year-round' },
      ],
      images: [{ url: images.herb, alt: 'Palak Spinach Seeds', isPrimary: true }],
      badges: ['new'],
      isFeatured: false,
      isActive: true,
      publishedAt: new Date(),
    },
    [
      { sku: 'TS-PAL-50', packLabel: '50 g', packQty: 50, packUnit: 'g', pricePaise: 7500, compareAtPaise: 9500, onHand: 160 },
      { sku: 'TS-PAL-250', packLabel: '250 g', packQty: 250, packUnit: 'g', pricePaise: 24000, compareAtPaise: 29000, onHand: 75 },
    ],
  )

  const kitProd = await upsertProduct(
    {
      name: 'Tamim Kitchen Garden 8-Crop Kit',
      slug: 'tamim-kitchen-garden-8-crop-kit',
      categoryId: cats['kitchen-garden-kits']._id,
      cropType: 'Combo Kit',
      seedVariety: 'Terrace & Home Pack',
      shortDescription: 'Complete 8-packet vegetable & herb seed kit for terrace & backyard gardens.',
      attributeLine: '8 seasonal varieties • Sowing guide included',
      description: 'Curated home-garden kit with tomato, chilli, okra, brinjal, coriander, spinach, cucumber, and marigold.',
      specifications: [
        { key: 'Pack contents', value: '8 Individual Pouches' },
        { key: 'Germination', value: '≥ 85%' },
        { key: 'Ideal for', value: 'Terrace, Pots & Backyard' },
      ],
      images: [{ url: images.promo, alt: 'Kitchen Garden Seed Kit', isPrimary: true }],
      badges: ['bestseller'],
      isFeatured: true,
      isActive: true,
      publishedAt: new Date(),
    },
    [
      { sku: 'TS-KIT-08', packLabel: '8-Pack Kit', packQty: 8, packUnit: 'packet', weightGrams: 120, pricePaise: 29900, compareAtPaise: 39900, onHand: 110 },
    ],
  )

  await upsertProduct(
    {
      name: 'Tamim Mustard Pusa Bold',
      slug: 'tamim-mustard-pusa-bold',
      categoryId: cats['field-crops']._id,
      cropType: 'Mustard',
      seedVariety: 'Pusa Bold',
      shortDescription: 'Bold-seeded high-oil mustard suited for Rabi sowing.',
      attributeLine: '40%+ oil content • Shattering resistant',
      description: 'High-yielding bold mustard variety bred for northern and central Indian winter seasons.',
      specifications: [
        { key: 'Germination', value: '≥ 85%' },
        { key: 'Maturity', value: '130–140 days' },
        { key: 'Season', value: 'Rabi' },
      ],
      images: [{ url: images.field, alt: 'Mustard Field Crop', isPrimary: true }],
      badges: ['popular'],
      isFeatured: false,
      isActive: true,
      publishedAt: new Date(),
    },
    [
      { sku: 'TS-MUS-500', packLabel: '500 g', packQty: 500, packUnit: 'g', pricePaise: 14900, compareAtPaise: 18500, onHand: 140 },
      { sku: 'TS-MUS-1K', packLabel: '1 kg', packQty: 1, packUnit: 'kg', pricePaise: 27500, compareAtPaise: 33000, onHand: 85 },
    ],
  )

  await upsertProduct(
    {
      name: 'Tamim Maize Hybrid Gold-7',
      slug: 'tamim-maize-hybrid-gold-7',
      categoryId: cats['field-crops']._id,
      cropType: 'Maize',
      seedVariety: 'Gold-7',
      shortDescription: 'Sturdy single-cross maize hybrid with deep orange grains.',
      attributeLine: 'Drought tolerant • Heavy cob fill',
      description: 'Gold-7 performs consistently across rainfed and irrigated Kharif and Rabi maize belts.',
      specifications: [
        { key: 'Germination', value: '≥ 90%' },
        { key: 'Maturity', value: '95–105 days' },
        { key: 'Season', value: 'Kharif / Rabi' },
      ],
      images: [{ url: images.hybrid, alt: 'Hybrid Maize Seeds', isPrimary: true }],
      badges: ['bestseller'],
      isFeatured: false,
      isActive: true,
      publishedAt: new Date(),
    },
    [
      { sku: 'TS-MAI-1K', packLabel: '1 kg', packQty: 1, packUnit: 'kg', pricePaise: 32000, compareAtPaise: 38000, onHand: 120 },
      { sku: 'TS-MAI-5K', packLabel: '5 kg', packQty: 5, packUnit: 'kg', pricePaise: 145000, compareAtPaise: 169000, onHand: 40 },
    ],
  )

  await upsertProduct(
    {
      name: 'Tamim Sunflower Sunbright',
      slug: 'tamim-sunflower-sunbright',
      categoryId: cats['flower-seeds']._id,
      cropType: 'Sunflower',
      seedVariety: 'Sunbright',
      shortDescription: 'Tall golden-yellow ornamental & pollinator-friendly sunflower.',
      attributeLine: 'Large bright heads • Easy germination',
      description: 'Ideal for garden borders, cut flowers, and attracting pollinators around vegetable plots.',
      specifications: [
        { key: 'Germination', value: '≥ 80%' },
        { key: 'Bloom time', value: '55–65 days' },
      ],
      images: [{ url: images.flower, alt: 'Sunflower Seeds', isPrimary: true }],
      badges: ['popular'],
      isFeatured: false,
      isActive: true,
      publishedAt: new Date(),
    },
    [
      { sku: 'TS-SUN-10', packLabel: '10 g', packQty: 10, packUnit: 'g', pricePaise: 9500, compareAtPaise: 12000, onHand: 160 },
      { sku: 'TS-SUN-25', packLabel: '25 g', packQty: 25, packUnit: 'g', pricePaise: 21000, compareAtPaise: 25000, onHand: 90 },
    ],
  )

  await upsertProduct(
    {
      name: 'Tamim Sweet Basil Genovese',
      slug: 'tamim-sweet-basil-genovese',
      categoryId: cats['herb-seeds']._id,
      cropType: 'Basil',
      seedVariety: 'Genovese',
      shortDescription: 'Aromatic culinary sweet basil for containers and raised beds.',
      attributeLine: 'Fragrant broad leaves • Fast regrowth',
      description: 'Classic broad-leaf culinary basil suited for balcony pots, hydroponics, and market growers.',
      specifications: [
        { key: 'Germination', value: '≥ 80%' },
        { key: 'First harvest', value: '35–40 days' },
      ],
      images: [{ url: images.herb, alt: 'Sweet Basil Seeds', isPrimary: true }],
      badges: ['new'],
      isFeatured: false,
      isActive: true,
      publishedAt: new Date(),
    },
    [
      { sku: 'TS-BAS-10', packLabel: '10 g', packQty: 10, packUnit: 'g', pricePaise: 11000, compareAtPaise: 13500, onHand: 140 },
      { sku: 'TS-BAS-25', packLabel: '25 g', packQty: 25, packUnit: 'g', pricePaise: 24000, compareAtPaise: 29000, onHand: 65 },
    ],
  )

  await upsertProduct(
    {
      name: 'Tamim Muskmelon Golden Sweet',
      slug: 'tamim-muskmelon-golden-sweet',
      categoryId: cats['fruit-seeds']._id,
      cropType: 'Muskmelon',
      seedVariety: 'MM-GS',
      shortDescription: 'Aromatic netted muskmelon with rich salmon-orange flesh.',
      attributeLine: 'High sweetness • Uniform netting',
      description: 'Bred for summer and river-bed cultivation with strong vine cover and crisp, fragrant flesh.',
      specifications: [
        { key: 'Germination', value: '≥ 85%' },
        { key: 'Maturity', value: '70–75 days' },
        { key: 'Fruit weight', value: '1.2–1.6 kg' },
      ],
      images: [{ url: images.fruit, alt: 'Muskmelon Seeds', isPrimary: true }],
      badges: ['popular'],
      isFeatured: false,
      isActive: true,
      publishedAt: new Date(),
    },
    [
      { sku: 'TS-MEL-25', packLabel: '25 g', packQty: 25, packUnit: 'g', pricePaise: 22500, compareAtPaise: 26500, onHand: 95 },
      { sku: 'TS-MEL-50', packLabel: '50 g', packQty: 50, packUnit: 'g', pricePaise: 41000, compareAtPaise: 48000, onHand: 45 },
    ],
  )

  await upsertProduct(
    {
      name: 'Tamim Fenugreek Kasuri',
      slug: 'tamim-fenugreek-kasuri',
      categoryId: cats['leafy-greens']._id,
      cropType: 'Fenugreek',
      seedVariety: 'Kasuri Methi',
      shortDescription: 'Fragrant multi-cut methi leaves for kitchen gardens & farms.',
      attributeLine: 'Intense aroma • Quick 25-day cut',
      description: 'Traditional Kasuri methi selection delivering dense, aromatic foliage across multiple cuttings.',
      specifications: [
        { key: 'Germination', value: '≥ 85%' },
        { key: 'First cutting', value: '25–30 days' },
      ],
      images: [{ url: images.cucumber, alt: 'Kasuri Methi Seeds', isPrimary: true }],
      badges: ['new'],
      isFeatured: false,
      isActive: true,
      publishedAt: new Date(),
    },
    [
      { sku: 'TS-MET-50', packLabel: '50 g', packQty: 50, packUnit: 'g', pricePaise: 6900, compareAtPaise: 8900, onHand: 180 },
      { sku: 'TS-MET-250', packLabel: '250 g', packQty: 250, packUnit: 'g', pricePaise: 24900, compareAtPaise: 29900, onHand: 90 },
    ],
  )

  await upsertProduct(
    {
      name: 'Tamim Bottle Gourd Long Green',
      slug: 'tamim-bottle-gourd-long-green',
      categoryId: cats['hybrid-seeds']._id,
      cropType: 'Bottle Gourd',
      seedVariety: 'BG-LG',
      shortDescription: 'Cylindrical tender bottle gourd hybrid for trellises & fields.',
      attributeLine: 'Heavy vine bearing • Uniform 35 cm fruits',
      description: 'Vigorous hybrid lauki producing glossy light-green cylindrical fruits suited for summer and Kharif.',
      specifications: [
        { key: 'Germination', value: '≥ 85%' },
        { key: 'Maturity', value: '55–60 days' },
      ],
      images: [{ url: images.cucumber, alt: 'Bottle Gourd Hybrid Seeds', isPrimary: true }],
      badges: ['bestseller'],
      isFeatured: false,
      isActive: true,
      publishedAt: new Date(),
    },
    [
      { sku: 'TS-BGD-10', packLabel: '10 g', packQty: 10, packUnit: 'g', pricePaise: 11500, compareAtPaise: 14000, onHand: 130 },
      { sku: 'TS-BGD-50', packLabel: '50 g', packQty: 50, packUnit: 'g', pricePaise: 44000, compareAtPaise: 52000, onHand: 55 },
    ],
  )

  await upsertProduct(
    {
      name: 'Tamim Herb & Salad Balcony Kit',
      slug: 'tamim-herb-salad-balcony-kit',
      categoryId: cats['kitchen-garden-kits']._id,
      cropType: 'Combo Kit',
      seedVariety: '6-Herb & Leaf Pack',
      shortDescription: 'Coriander, spinach, methi, sweet basil, cucumber & cherry tomato kit.',
      attributeLine: '6-pack starter box • Ideal for balconies',
      description: 'Curated urban & terrace starter kit with six fast-growing culinary herbs and salad crops.',
      specifications: [
        { key: 'Pack contents', value: '6 Individual Pouches' },
        { key: 'Germination', value: '≥ 85%' },
      ],
      images: [{ url: images.herb, alt: 'Herb & Salad Balcony Kit', isPrimary: true }],
      badges: ['new'],
      isFeatured: false,
      isActive: true,
      publishedAt: new Date(),
    },
    [
      { sku: 'TS-HKT-06', packLabel: '6-Pack Kit', packQty: 6, packUnit: 'packet', weightGrams: 90, pricePaise: 24900, compareAtPaise: 32900, onHand: 95 },
    ],
  )

  await Banner.deleteMany({})
  await Banner.insertMany([
    {
      title: 'Good Seeds for a Good Harvest',
      subtitle: 'High quality seeds for healthier crops, higher yields and a greener tomorrow.',
      image: { url: images.hero, alt: 'Farm field at sunrise' },
      href: '/shop',
      cta: 'Shop Seeds',
      placement: 'home_hero',
      isActive: true,
      sortOrder: 0,
    },
    {
      title: 'Hybrid Seeds Built for Indian Farms',
      subtitle: 'Strong germination, clear packs, and varieties suited to local seasons.',
      image: { url: images.promo, alt: 'Healthy crop rows' },
      href: '/shop?featured=1',
      cta: 'Shop Hybrids',
      placement: 'home_hero',
      isActive: true,
      sortOrder: 1,
    },
    {
      title: 'Trusted Seeds for a Better Tomorrow',
      subtitle: 'Quality assured • Research based • Farmer focused • Sustainable farming',
      image: { url: images.mid, alt: 'Green plants in field' },
      href: '/about',
      cta: 'Learn More',
      placement: 'home_mid',
      isActive: true,
      sortOrder: 0,
    },
    {
      title: 'Vegetable Seeds',
      subtitle: 'Tomato, chilli, okra and more',
      image: { url: images.tomato, alt: 'Vegetable seeds' },
      href: '/category/vegetable-seeds',
      cta: 'Shop Now',
      placement: 'category_strip',
      isActive: true,
      sortOrder: 0,
    },
    {
      title: 'Flower Seeds',
      subtitle: 'Bright blooms for every season',
      image: { url: images.flower, alt: 'Flower seeds' },
      href: '/category/flower-seeds',
      cta: 'Shop Now',
      placement: 'category_strip',
      isActive: true,
      sortOrder: 1,
    },
  ])

  await Testimonial.deleteMany({})
  await Testimonial.insertMany([
    {
      name: 'Ramesh Singh',
      location: 'Punjab, India',
      quote:
        'Tamim Seeds gave my tomato crop stronger germination and better marketable fruits this season.',
      photoUrl: images.farmer,
      sortOrder: 1,
      isActive: true,
    },
    {
      name: 'Lakshmi Devi',
      location: 'Andhra Pradesh',
      quote: 'Clear pack sizes and honest quality. We reorder chilli hybrid every season.',
      photoUrl: images.farmer2,
      sortOrder: 2,
      isActive: true,
    },
    {
      name: 'Suresh Patil',
      location: 'Nashik, Maharashtra',
      quote: 'Consistent picking weight and zero germination surprises across 3 acres of okra and cucumber.',
      photoUrl: images.farmer,
      sortOrder: 3,
      isActive: true,
    },
    {
      name: 'Gurpreet Kaur',
      location: 'Karnal, Haryana',
      quote: 'Fast delivery to our village pin code and the kitchen garden kit kept our family stocked all winter.',
      photoUrl: images.farmer2,
      sortOrder: 4,
      isActive: true,
    },
  ])

  await BlogPost.findOneAndUpdate(
    { slug: 'sowing-tips-for-kharif' },
    {
      title: 'Sowing Tips for Kharif',
      slug: 'sowing-tips-for-kharif',
      excerpt: 'Practical guidance for monsoon sowing with Tamim hybrids.',
      body: 'Prepare beds well, treat seed as recommended, and monitor moisture in the first fortnight. Ensure raised beds in heavy rainfall districts so young roots avoid waterlogging.',
      coverUrl: images.field,
      isPublished: true,
      publishedAt: new Date(),
    },
    { upsert: true },
  )

  await BlogPost.findOneAndUpdate(
    { slug: 'nursery-management-healthy-seedlings' },
    {
      title: 'Nursery Management for Healthy Seedlings',
      slug: 'nursery-management-healthy-seedlings',
      excerpt: 'How cocopeat trays, moisture control, and hardening boost transplant survival.',
      body: 'Use sterilised cocopeat and vermiculite in pro-trays for uniform emergence. Keep seedlings under 50% shade net for the first two weeks and gradually expose to sunlight 4 days before field transplanting.',
      coverUrl: images.promo,
      isPublished: true,
      publishedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    },
    { upsert: true },
  )

  await BlogPost.findOneAndUpdate(
    { slug: 'drip-irrigation-mulching-guide' },
    {
      title: 'Drip Irrigation & Mulching for Higher Yields',
      slug: 'drip-irrigation-mulching-guide',
      excerpt: 'Cut water use by 40% while keeping root zones cooler and weed-free.',
      body: 'Pairing inline drip laterals with silver-black plastic mulch reduces evaporation, suppresses early weeds, and keeps soil temperature steady for tomato, chilli, and melon crops.',
      coverUrl: images.mid,
      isPublished: true,
      publishedAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
    },
    { upsert: true },
  )

  await BlogPost.findOneAndUpdate(
    { slug: 'pre-sowing-seed-treatment' },
    {
      title: 'Pre-Sowing Seed & Soil Hygiene Checklist',
      slug: 'pre-sowing-seed-treatment',
      excerpt: 'Five practical steps before sowing to prevent damping-off and early wilt.',
      body: 'Check drainage slopes, incorporate well-decomposed compost 15 days ahead, avoid sowing deeper than 2x seed width, and keep light morning irrigation until full emergence.',
      coverUrl: images.hybrid,
      isPublished: true,
      publishedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
    },
    { upsert: true },
  )

  await CropGuide.findOneAndUpdate(
    { slug: 'tomato-crop-guide' },
    {
      title: 'Tomato Crop Guide',
      slug: 'tomato-crop-guide',
      cropType: 'Tomato',
      excerpt: 'From nursery to harvest for Tamim tomato hybrids.',
      body: 'Use a healthy raised nursery, transplant seedlings at 25–30 days with 60 × 45 cm spacing, stake early, and follow a balanced NPK + calcium nutrition schedule for firm, crack-free harvests.',
      coverUrl: images.tomato,
      isPublished: true,
    },
    { upsert: true },
  )

  await CropGuide.findOneAndUpdate(
    { slug: 'chilli-crop-guide' },
    {
      title: 'Chilli Crop Guide',
      slug: 'chilli-crop-guide',
      cropType: 'Chilli',
      excerpt: 'Transplanting, spacing, and picking practices for high-pungency hybrids.',
      body: 'Transplant 30–35 day seedlings into well-drained loamy soil. Maintain 60 × 45 cm spacing, irrigate uniformly during flowering, and harvest mature pods every 8–10 days to sustain continuous flushes.',
      coverUrl: images.chilli,
      isPublished: true,
    },
    { upsert: true },
  )

  await CropGuide.findOneAndUpdate(
    { slug: 'okra-crop-guide' },
    {
      title: 'Okra Crop Guide',
      slug: 'okra-crop-guide',
      cropType: 'Okra',
      excerpt: 'Direct sowing, spacing, and tender-pod harvest intervals for OK-18.',
      body: 'Soak seeds in lukewarm water for 6 hours before direct ridge sowing at 45 × 30 cm spacing. Pick tender pods every 2–3 days once flowering begins to maximise continuous yield.',
      coverUrl: images.okra,
      isPublished: true,
    },
    { upsert: true },
  )

  await CropGuide.findOneAndUpdate(
    { slug: 'watermelon-crop-guide' },
    {
      title: 'Watermelon Crop Guide',
      slug: 'watermelon-crop-guide',
      cropType: 'Watermelon',
      excerpt: 'Pit preparation, vine training, and sweetness management for Sugar Queen.',
      body: 'Sow 2 seeds per hill on raised channels spaced 2.0 × 0.75 m. Provide balanced potash during fruit enlargement and taper irrigation 7 days prior to harvest for peak Brix sweetness.',
      coverUrl: images.fruit,
      isPublished: true,
    },
    { upsert: true },
  )

  await LandingPage.findOneAndUpdate(
    { key: 'ads-campaign' },
    {
      key: 'ads-campaign',
      isPublished: true,
      seoTitle: 'Tamim Seeds | Premium Seeds for a Better Harvest',
      seoDescription:
        'Tamim Seeds by Nur International — premium, lab-tested seed varieties trusted by Indian farmers.',
      brandName: 'Tamim Seeds',
      legalLine: 'A Nur International Brand',
      heroEyebrow: 'National Seed Campaign',
      heroHeadline: 'Good Seeds. Great Harvests.',
      heroSubheadline:
        'Lab-tested genetics, honest packs, and varieties built for Indian soil — so every season starts stronger.',
      heroImageUrl: images.hero,
      heroOverlayStrength: 72,
      primaryCta: { label: 'Shop Premium Seeds', href: '/shop' },
      secondaryCta: { label: 'Explore Crop Guide', href: '/crop-guide' },
      stats: [
        { value: '10K+', label: 'Farmers trust us' },
        { value: '98%', label: 'Satisfaction' },
        { value: '28+', label: 'States served' },
        { value: '500+', label: 'Seed varieties' },
      ],
      storyEyebrow: 'The Brand',
      storyTitle: 'Built for Indian farms. Backed by Nur International.',
      storyBody:
        'Tamim Seeds brings premium agricultural genetics to growers who refuse to compromise. Clear packs. Strong germination. Season-after-season reliability.',
      storyImageUrl: images.field,
      pillarsTitle: 'Why growers choose Tamim',
      pillarsSubtitle: 'Campaign-grade quality, delivered with agronomic clarity.',
      pillars: [
        {
          title: 'Lab-tested quality',
          body: 'Every lot is verified for vigour so your first flush of germination is confident.',
          imageUrl: images.hybrid,
        },
        {
          title: 'Higher marketable yield',
          body: 'Hybrids and OP lines selected for Indian climates, markets, and crop windows.',
          imageUrl: images.tomato,
        },
        {
          title: 'Honest packs',
          body: 'Clear labels, pack sizes, and guidance farmers can trust before they sow.',
          imageUrl: images.promo,
        },
      ],
      showcaseEyebrow: 'Season picks',
      showcaseTitle: 'Seeds that perform under pressure',
      showcaseSubtitle: 'Featured Tamim varieties ready for your next sowing window.',
      showcaseCta: { label: 'Browse all seeds', href: '/shop' },
      highlights: [
        {
          title: 'Vegetable hybrids',
          body: 'Tomato, chilli, okra and more — pack-ready for market growers.',
          imageUrl: images.chilli,
          href: '/category/vegetable-seeds',
        },
        {
          title: 'Flower & herb lines',
          body: 'Bright borders and kitchen herbs with easy, reliable germination.',
          imageUrl: images.flower,
          href: '/category/flower-seeds',
        },
      ],
      voicesEyebrow: 'Farmer voices',
      voicesTitle: 'Trusted where harvests matter',
      voices: [
        {
          name: 'Ramesh Singh',
          location: 'Punjab',
          quote: 'Stronger germination and better marketable fruits — Tamim changed my tomato season.',
          photoUrl: images.farmer,
        },
        {
          name: 'Lakshmi Devi',
          location: 'Andhra Pradesh',
          quote: 'Clear packs, honest quality. We reorder chilli hybrid every season.',
          photoUrl: images.farmer2,
        },
      ],
      offerBadge: 'Limited campaign offer',
      offerTitle: 'Start the season with certified Tamim packs',
      offerBody: 'Use code TAMIM10 on qualifying orders. Premium seeds. Transparent pricing.',
      offerImageUrl: images.mid,
      offerCta: { label: 'Claim offer & shop', href: '/shop' },
      finalTitle: 'Ready for a greener tomorrow?',
      finalBody: 'Join thousands of growers who sow Tamim Seeds with confidence.',
      finalCta: { label: 'Shop Tamim Seeds now', href: '/shop' },
      stickyCtaLabel: 'Shop now',
      stickyCtaHref: '/shop',
      footerNote: '© Tamim Seeds · Nur International · Growing a Greener Tomorrow',
    },
    { upsert: true, new: true },
  )

  await Coupon.findOneAndUpdate(
    { code: 'TAMIM10' },
    {
      code: 'TAMIM10',
      type: 'percentage',
      value: 10,
      minSubtotalPaise: 50000,
      maxDiscountPaise: 20000,
      isActive: true,
      perUserLimit: 3,
      usageLimit: 500,
      startsAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
      endsAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    },
    { upsert: true },
  )

  await Coupon.findOneAndUpdate(
    { code: 'HARVEST50' },
    {
      code: 'HARVEST50',
      type: 'fixed',
      value: 5000,
      minSubtotalPaise: 99900,
      isActive: true,
      perUserLimit: 1,
      usageLimit: 200,
      startsAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
      endsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
    { upsert: true },
  )

  const demoBuyerHash = await User.hashPassword('Farmer@12345')
  const demoBuyer = await User.findOneAndUpdate(
    { email: 'ramesh.kisan@tamimseeds.in' },
    {
      name: 'Ramesh Singh',
      email: 'ramesh.kisan@tamimseeds.in',
      phone: '9876501234',
      passwordHash: demoBuyerHash,
      role: ROLES.CUSTOMER,
      status: 'active',
    },
    { upsert: true, new: true },
  )

  const tomVar = await ProductVariant.findOne({ sku: 'TS-TOM-10' }).lean()
  const chiVar = await ProductVariant.findOne({ sku: 'TS-CHI-10' }).lean()
  const briVar = await ProductVariant.findOne({ sku: 'TS-BRI-10' }).lean()

  if (demoBuyer && tomVar && chiVar && briVar) {
    const demoOrder = await Order.findOneAndUpdate(
      { orderNumber: 'TS-DEMO-1001' },
      {
        orderNumber: 'TS-DEMO-1001',
        userId: demoBuyer._id,
        isGuest: false,
        status: 'delivered',
        paymentMethod: 'prepaid',
        items: [
          {
            productId: tomatoProd._id,
            variantId: tomVar._id,
            name: tomatoProd.name,
            slug: tomatoProd.slug,
            sku: tomVar.sku,
            packLabel: tomVar.packLabel,
            imageUrl: images.tomato,
            quantity: 2,
            unitPricePaise: tomVar.pricePaise,
            lineTotalPaise: tomVar.pricePaise * 2,
          },
          {
            productId: chilliProd._id,
            variantId: chiVar._id,
            name: chilliProd.name,
            slug: chilliProd.slug,
            sku: chiVar.sku,
            packLabel: chiVar.packLabel,
            imageUrl: images.chilli,
            quantity: 1,
            unitPricePaise: chiVar.pricePaise,
            lineTotalPaise: chiVar.pricePaise,
          },
          {
            productId: brinjalProd._id,
            variantId: briVar._id,
            name: brinjalProd.name,
            slug: brinjalProd.slug,
            sku: briVar.sku,
            packLabel: briVar.packLabel,
            imageUrl: images.brinjal,
            quantity: 1,
            unitPricePaise: briVar.pricePaise,
            lineTotalPaise: briVar.pricePaise,
          },
        ],
        shippingAddress: {
          fullName: 'Ramesh Singh',
          phone: '9876501234',
          line1: 'Village Kisanpur, GT Road',
          city: 'Ludhiana',
          state: 'Punjab',
          pincode: '141001',
          country: 'India',
        },
        pricing: {
          subtotalPaise: tomVar.pricePaise * 2 + chiVar.pricePaise + briVar.pricePaise,
          discountPaise: 0,
          shippingPaise: 7900,
          taxPaise: 2640,
          codFeePaise: 0,
          totalPaise: tomVar.pricePaise * 2 + chiVar.pricePaise + briVar.pricePaise + 7900 + 2640,
        },
        deliveredAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      },
      { upsert: true, new: true },
    )

    const seededReviews = [
      {
        productId: tomatoProd._id,
        rating: 5,
        title: 'Strong germination & uniform fruit size',
        body: 'Sowed TH-42 across 1 acre in pro-trays. Over 90% germination in 6 days and firm fruits for transport.',
      },
      {
        productId: chilliProd._id,
        rating: 5,
        title: 'Heavy bearing and vibrant green pods',
        body: 'Continuous picking through the season with great market weight and pungency.',
      },
      {
        productId: brinjalProd._id,
        rating: 4,
        title: 'Glossy purple harvest',
        body: 'Consistent flower set and attractive glossy finish that buyers in the mandi preferred.',
      },
      {
        productId: cucumberProd._id,
        rating: 5,
        title: 'Early picking in 45 days',
        body: 'Crisp uniform cucumbers with fast vine establishment and great market price.',
      },
      {
        productId: okraProd._id,
        rating: 5,
        title: 'Tender dark-green pods',
        body: 'Strong plant stand even in peak summer heat. Zero off-types in our 50 g pack.',
      },
      {
        productId: kitProd._id,
        rating: 5,
        title: 'Perfect terrace starter kit',
        body: 'Every single pouch sprouted within a week on our rooftop grow bags.',
      },
    ]

    for (const r of seededReviews) {
      await Review.findOneAndUpdate(
        { productId: r.productId, userId: demoBuyer._id },
        {
          productId: r.productId,
          userId: demoBuyer._id,
          orderId: demoOrder._id,
          rating: r.rating,
          title: r.title,
          body: r.body,
          status: 'approved',
        },
        { upsert: true },
      )
      await Product.findByIdAndUpdate(r.productId, {
        averageRating: r.rating,
        reviewCount: 1,
      })
    }
  }

  if (!silent) {
    const msg = process.env.NO_COLOR
      ? '  ✓ Database seeded successfully'
      : '  \x1b[1;32m✓\x1b[0m \x1b[1mDatabase seeded successfully\x1b[0m'
    console.log(msg)
  }
}

const isDirect = process.argv[1] && process.argv[1].includes('seed.js')
if (isDirect) {
  connectDb()
    .then(() => runSeed())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}
