import { z } from 'zod'

export const addressBody = z.object({
  label: z.string().optional(),
  fullName: z.string().min(2),
  phone: z.string().min(10),
  line1: z.string().min(3),
  line2: z.string().optional(),
  city: z.string().min(2),
  state: z.string().min(2),
  pincode: z.string().regex(/^\d{6}$/, 'PIN must be 6 digits'),
  isDefault: z.boolean().optional(),
})

export const checkoutAddress = addressBody.omit({ label: true, isDefault: true })
