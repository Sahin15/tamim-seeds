import { Product } from '../modules/products/product.model.js'
import { env } from '../config/env.js'
import { runSeed } from './seed.js'

export async function seedIfEmpty() {
  const count = await Product.countDocuments()
  if (count > 0 && env.NODE_ENV === 'production') return { seeded: false }
  await runSeed({ silent: true })
  return { seeded: true }
}
