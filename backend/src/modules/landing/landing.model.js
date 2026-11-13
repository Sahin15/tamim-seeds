import mongoose from 'mongoose'

const ctaSchema = new mongoose.Schema(
  {
    label: { type: String, default: '' },
    href: { type: String, default: '/shop' },
  },
  { _id: false },
)

const statSchema = new mongoose.Schema(
  {
    value: { type: String, required: true },
    label: { type: String, required: true },
  },
  { _id: false },
)

const pillarSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    body: { type: String, required: true },
    imageUrl: String,
  },
  { _id: false },
)

const voiceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    location: { type: String, default: '' },
    quote: { type: String, required: true },
    photoUrl: String,
  },
  { _id: false },
)

const highlightSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    body: { type: String, default: '' },
    imageUrl: String,
    href: { type: String, default: '/shop' },
  },
  { _id: false },
)

const landingPageSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: 'ads-campaign' },
    isPublished: { type: Boolean, default: true },
    seoTitle: { type: String, default: 'Tamim Seeds | Premium Seeds for a Better Harvest' },
    seoDescription: {
      type: String,
      default:
        'Tamim Seeds by Nur International — premium, lab-tested seed varieties trusted by Indian farmers. Shop high-germination hybrids today.',
    },
    brandName: { type: String, default: 'Tamim Seeds' },
    legalLine: { type: String, default: 'A Nur International Brand' },
    heroEyebrow: { type: String, default: 'Premium Seed Campaign' },
    heroHeadline: { type: String, default: 'Good Seeds. Great Harvests.' },
    heroSubheadline: {
      type: String,
      default:
        'Lab-tested genetics, honest packs, and varieties built for Indian soil — so every season starts stronger.',
    },
    heroImageUrl: {
      type: String,
      default: '/demo/hero.jpg',
    },
    heroOverlayStrength: { type: Number, default: 70 },
    primaryCta: {
      type: ctaSchema,
      default: () => ({ label: 'Shop Premium Seeds', href: '/shop' }),
    },
    secondaryCta: {
      type: ctaSchema,
      default: () => ({ label: 'Explore Crop Guide', href: '/crop-guide' }),
    },
    stats: {
      type: [statSchema],
      default: () => [
        { value: '10K+', label: 'Farmers trust us' },
        { value: '98%', label: 'Satisfaction' },
        { value: '28+', label: 'States served' },
        { value: '500+', label: 'Seed varieties' },
      ],
    },
    storyEyebrow: { type: String, default: 'The Brand' },
    storyTitle: { type: String, default: 'Built for Indian farms. Backed by Nur International.' },
    storyBody: {
      type: String,
      default:
        'Tamim Seeds brings premium agricultural genetics to growers who refuse to compromise. Clear packs. Strong germination. Season-after-season reliability.',
    },
    storyImageUrl: {
      type: String,
      default: '/demo/field.jpg',
    },
    pillarsTitle: { type: String, default: 'Why growers choose Tamim' },
    pillarsSubtitle: {
      type: String,
      default: 'Campaign-grade quality, delivered with agronomic clarity.',
    },
    pillars: {
      type: [pillarSchema],
      default: () => [
        {
          title: 'Lab-tested quality',
          body: 'Every lot is verified for vigour so your first flush of germination is confident.',
          imageUrl: '/demo/hybrid.jpg',
        },
        {
          title: 'Higher marketable yield',
          body: 'Hybrids and OP lines selected for Indian climates, markets, and crop windows.',
          imageUrl: '/demo/tomato.jpg',
        },
        {
          title: 'Honest packs',
          body: 'Clear labels, pack sizes, and guidance farmers can trust before they sow.',
          imageUrl: '/demo/promo.jpg',
        },
      ],
    },
    showcaseEyebrow: { type: String, default: 'Season picks' },
    showcaseTitle: { type: String, default: 'Seeds that perform under pressure' },
    showcaseSubtitle: {
      type: String,
      default: 'Featured Tamim varieties ready for your next sowing window.',
    },
    showcaseCta: {
      type: ctaSchema,
      default: () => ({ label: 'Browse all seeds', href: '/shop' }),
    },
    highlights: {
      type: [highlightSchema],
      default: () => [
        {
          title: 'Vegetable hybrids',
          body: 'Tomato, chilli, okra and more — pack-ready for market growers.',
          imageUrl: '/demo/chilli.jpg',
          href: '/category/vegetable-seeds',
        },
        {
          title: 'Flower & herb lines',
          body: 'Bright borders and kitchen herbs with easy, reliable germination.',
          imageUrl: '/demo/flower.jpg',
          href: '/category/flower-seeds',
        },
      ],
    },
    voicesEyebrow: { type: String, default: 'Farmer voices' },
    voicesTitle: { type: String, default: 'Trusted where harvests matter' },
    voices: {
      type: [voiceSchema],
      default: () => [
        {
          name: 'Ramesh Singh',
          location: 'Punjab',
          quote:
            'Stronger germination and better marketable fruits — Tamim changed my tomato season.',
          photoUrl: '/demo/farmer1.jpg',
        },
        {
          name: 'Lakshmi Devi',
          location: 'Andhra Pradesh',
          quote: 'Clear packs, honest quality. We reorder chilli hybrid every season.',
          photoUrl: '/demo/farmer2.jpg',
        },
      ],
    },
    offerBadge: { type: String, default: 'Limited campaign offer' },
    offerTitle: { type: String, default: 'Start the season with certified Tamim packs' },
    offerBody: {
      type: String,
      default: 'Use code TAMIM10 on qualifying orders. Premium seeds. Transparent pricing.',
    },
    offerImageUrl: {
      type: String,
      default: '/demo/mid-banner.jpg',
    },
    offerCta: {
      type: ctaSchema,
      default: () => ({ label: 'Claim offer & shop', href: '/shop' }),
    },
    finalTitle: { type: String, default: 'Ready for a greener tomorrow?' },
    finalBody: {
      type: String,
      default: 'Join thousands of growers who sow Tamim Seeds with confidence.',
    },
    finalCta: {
      type: ctaSchema,
      default: () => ({ label: 'Shop Tamim Seeds now', href: '/shop' }),
    },
    stickyCtaLabel: { type: String, default: 'Shop now' },
    stickyCtaHref: { type: String, default: '/shop' },
    footerNote: {
      type: String,
      default: '© Tamim Seeds · Nur International · Growing a Greener Tomorrow',
    },
  },
  { timestamps: true },
)

export const LandingPage = mongoose.model('LandingPage', landingPageSchema)

export function defaultLandingPayload() {
  return new LandingPage().toObject()
}
