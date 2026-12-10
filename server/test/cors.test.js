import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildApp, startDatabase } from './harness.js'

const CLIENT = 'https://turftime.example.com'

let db
let app

beforeAll(async () => {
  db = await startDatabase()
  app = buildApp(db.connection, { corsOrigins: [CLIENT, 'http://localhost:5173'] })
})

afterAll(() => db.stop())

describe('CORS', () => {
  it('lets in a configured client origin', async () => {
    const response = await request(app).get('/api/turfs').set('Origin', CLIENT)
    expect(response.headers['access-control-allow-origin']).toBe(CLIENT)
  })

  it('allows the Authorization header on a preflight from a configured origin', async () => {
    const response = await request(app)
      .options('/api/bookings')
      .set('Origin', CLIENT)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'authorization,content-type')

    expect(response.status).toBe(204)
    expect(response.headers['access-control-allow-origin']).toBe(CLIENT)
    expect(response.headers['access-control-allow-headers'].toLowerCase()).toContain('authorization')
  })

  it('does not let in any other origin', async () => {
    const response = await request(app).get('/api/turfs').set('Origin', 'https://evil.example.com')
    expect(response.headers['access-control-allow-origin']).toBeUndefined()
  })
})
