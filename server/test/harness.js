import { MongoMemoryReplSet } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import { createApp } from '../src/app.js'

// A real MongoDB replica set, so transactions and unique indexes behave as on Atlas
export async function startDatabase() {
  const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } })
  const connection = await mongoose.createConnection(replSet.getUri('turftime-test')).asPromise()

  return {
    connection,
    async reset() {
      await connection.dropDatabase()
    },
    async stop() {
      await connection.close()
      await replSet.stop()
    },
  }
}

export function buildApp(connection, overrides = {}) {
  return createApp({
    connection,
    verifyToken: async () => {
      throw new Error('No token verifier in this test')
    },
    now: () => new Date('2026-12-10T08:20:00Z'),
    ...overrides,
  })
}
