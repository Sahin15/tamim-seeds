import mongoose from 'mongoose'

const storeSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: 'default' },
    storeName: { type: String, default: 'Tamim Seeds' },
    legalName: { type: String, default: 'Nur International' },
    tagline: { type: String, default: 'Seeds of Premium Quality' },
    slogan: { type: String, default: 'Growing a Greener Tomorrow' },
    supportEmail: { type: String, default: 'support@tamimseeds.in' },
    supportPhone: { type: String, default: '+91 98765 43210' },
    gstin: String,
    defaultHsn: String,
    defaultGstRateBps: { type: Number, default: 500 },
    address: {
      line1: String,
      city: String,
      state: String,
      pincode: String,
    },
    shipping: {
      freeAbovePaise: { type: Number, default: 150000 },
      defaultPaise: { type: Number, default: 7900 },
      unknownPolicy: { type: String, enum: ['allow', 'deny'], default: 'allow' },
      unknownZone: { type: String, default: 'rest' },
      unknownEtdDays: { type: Number, default: 7 },
      unknownCod: { type: Boolean, default: false },
      codEnabled: { type: Boolean, default: true },
      codMaxPaise: { type: Number, default: 500000 },
      codFeePaise: { type: Number, default: 4000 },
      codFeeBps: { type: Number, default: 0 },
      rateCard: { type: mongoose.Schema.Types.Mixed },
    },
    homepageStats: {
      farmers: { type: String, default: '10K+' },
      products: { type: String, default: '500+' },
      states: { type: String, default: '28+' },
      satisfaction: { type: String, default: '98%' },
    },
    hero: {
      title: { type: String, default: 'Good Seeds for a Good Harvest' },
      subtitle: {
        type: String,
        default: 'High quality seeds for healthier crops, higher yields and a greener tomorrow.',
      },
      imageUrl: {
        type: String,
        default:
          'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?auto=format&fit=crop&w=1600&q=80',
      },
    },
    social: {
      whatsapp: String,
      instagram: String,
      facebook: String,
      youtube: String,
    },
    farmerSupportHtml: {
      type: String,
      default:
        'Call our agronomy desk for sowing guidance, pack authenticity checks, and order help.',
    },
    aboutHtml: {
      type: String,
      default:
        'Tamim Seeds is a Nur International brand delivering premium agricultural seeds across India.',
    },
    maintenanceMode: { type: Boolean, default: false },
  },
  { timestamps: true },
)

export const StoreSettings = mongoose.model('StoreSettings', storeSettingsSchema)
