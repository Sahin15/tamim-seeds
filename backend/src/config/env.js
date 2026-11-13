import { z } from 'zod'

const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  MONGODB_URI: z.string().min(1),
  JWT_SECRET: z.string().min(16),
  JWT_ACCESS_EXPIRES: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().default(30),
  CLIENT_URL: z.string().url(),
  ADMIN_URL: z.string().url().optional().or(z.literal('')).default(''),
  ADMIN_EMAIL: z.string().email(),
  ADMIN_PASSWORD: z.string().min(8),
  ADMIN_NAME: z.string().default('Admin'),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),
  RAZORPAY_KEY_ID: z.string().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().optional().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(''),
  PAYMENT_MOCK: z
    .string()
    .optional()
    .default('true')
    .transform((v) => v === 'true' || v === '1'),
  SHIPPING_PROVIDER: z.string().optional().default('manual'),
  SHIPPING_WEBHOOK_SECRET: z.string().optional().default('dev-shipping-secret'),
  SHIPPING_COURIER_TOKEN: z.string().optional().default(''),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().optional().default(587),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  SMTP_FROM: z.string().optional().default('Tamim Seeds <noreply@tamimseeds.in>'),
  NODE_ENV: z.string().optional().default('development'),
})

export const env = envSchema.parse(process.env)
