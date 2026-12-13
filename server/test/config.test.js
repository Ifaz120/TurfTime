import { describe, expect, it } from 'vitest'
import { readConfig } from '../src/config.js'
import { createConsoleSender, createEmailSender } from '../src/email.js'

const base = { MONGODB_URI: 'mongodb://example/turftime' }

describe('readConfig CLIENT_ORIGIN', () => {
  it('splits several origins and trims spaces and trailing slashes', () => {
    const config = readConfig({
      ...base,
      CLIENT_ORIGIN: ' https://turftime.vercel.app/ , http://localhost:5173,https://x.example.com// ',
    })
    expect(config.corsOrigins).toEqual([
      'https://turftime.vercel.app',
      'http://localhost:5173',
      'https://x.example.com',
    ])
  })

  it('ignores empty entries', () => {
    expect(readConfig({ ...base, CLIENT_ORIGIN: 'https://a.example.com,,' }).corsOrigins).toEqual([
      'https://a.example.com',
    ])
  })

  it('defaults to the local client', () => {
    expect(readConfig(base).corsOrigins).toEqual(['http://localhost:5173'])
  })

  it('stops with a clear message when MONGODB_URI is missing', () => {
    expect(() => readConfig({})).toThrow(/MONGODB_URI is not set/)
  })
})

describe('readConfig email', () => {
  it('has no email settings without both Gmail values, so emails are only logged', () => {
    expect(readConfig(base).email).toBeNull()
    expect(readConfig({ ...base, GMAIL_USER: 'a@gmail.com' }).email).toBeNull()
  })

  it('reads the Gmail settings and the jobs secret', () => {
    const config = readConfig({ ...base, GMAIL_USER: 'a@gmail.com', GMAIL_APP_PASSWORD: 'abcd', JOBS_SECRET: 's' })
    expect(config.email).toEqual({ user: 'a@gmail.com', appPassword: 'abcd', fromName: 'TurfTime' })
    expect(config.jobsSecret).toBe('s')
  })
})

describe('createEmailSender', () => {
  it('logs instead of sending when there are no credentials', async () => {
    const lines = []
    await createConsoleSender((line) => lines.push(line)).send({ to: 'a@b.com', subject: 'Hi', text: 'Body' })

    expect(lines[0]).toContain('a@b.com')
    expect(lines[0]).toContain('Hi')
  })

  it('picks the console sender without credentials', () => {
    expect(createEmailSender(null).send).toBeTypeOf('function')
  })
})
