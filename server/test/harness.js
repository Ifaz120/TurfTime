import { MongoMemoryReplSet } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import { createApp } from '../src/app.js'
import { prepareDatabase } from '../src/database.js'

// A real MongoDB replica set, so transactions and unique indexes behave as on Atlas
export async function startDatabase() {
  const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } })
  const connection = await mongoose.createConnection(replSet.getUri('turftime-test')).asPromise()

  return {
    connection,
    // Empties the database and rebuilds its indexes, as on a fresh deploy
    async reset() {
      await connection.dropDatabase()
      await prepareDatabase(connection)
    },
    async stop() {
      await connection.close()
      await replSet.stop()
    },
  }
}

// Test users. A token is "test-token:<uid>"; anything else is rejected like a bad Firebase token.
export const players = {
  rahim: { uid: 'uid-rahim', email: 'rahim@example.com', name: 'Rahim Uddin' },
  karim: { uid: 'uid-karim', email: 'karim@example.com', name: 'Karim Ahmed' },
  sana: { uid: 'uid-sana', email: 'sana@example.com', name: 'Sana Chowdhury' },
}

export function authHeader(player) {
  return { Authorization: `Bearer test-token:${player.uid}` }
}

export async function verifyTestToken(token) {
  const player = Object.values(players).find((p) => token === `test-token:${p.uid}`)
  if (!player) throw new Error('Invalid token')
  return player
}

// An email sender that keeps what it was asked to send. `failWith` makes every send reject.
export function createRecordingSender({ failWith } = {}) {
  const sent = []
  return {
    sent,
    async send(message) {
      if (failWith) throw failWith
      sent.push(message)
    },
  }
}

export const JOBS_SECRET = 'test-jobs-secret'

export function buildApp(connection, overrides = {}) {
  return createApp({
    emailSender: createRecordingSender(),
    jobsSecret: JOBS_SECRET,
    connection,
    verifyToken: verifyTestToken,
    now: () => new Date('2026-12-10T08:20:00Z'),
    ...overrides,
  })
}
