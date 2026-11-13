import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { env } from './env.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
let memoryServer = null

export async function connectDb() {
  mongoose.set('strictQuery', true)

  let uri = env.MONGODB_URI
  if (uri === 'memory' || process.env.MEMORY_DB === 'true') {
    const { MongoMemoryReplSet } = await import('mongodb-memory-server')
    // A single-node replica set, not a standalone mongod: multi-document
    // transactions in the payment capture path require one.
    memoryServer = await MongoMemoryReplSet.create({
      replSet: { count: 1 },
      binary: {
        downloadDir: path.resolve(__dirname, '../../node_modules/.cache/mongodb-memory-server'),
      },
    })
    uri = memoryServer.getUri('tamimseeds')
  }

  await mongoose.connect(uri)
  return { mode: memoryServer ? 'in-memory' : 'mongodb' }
}

export async function disconnectDb() {
  await mongoose.disconnect()
  if (memoryServer) await memoryServer.stop()
}

export function dbIsHealthy() {
  return mongoose.connection.readyState === 1
}
