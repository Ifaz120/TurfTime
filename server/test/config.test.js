import { describe, expect, it } from 'vitest'
import { readConfig } from '../src/config.js'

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
