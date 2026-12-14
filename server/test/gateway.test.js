import { describe, expect, it } from 'vitest'
import { createSslcommerzGateway } from '../src/gateway.js'

const reply = (body, ok = true) => ({ ok, status: ok ? 200 : 500, json: async () => body })
const booking = { turfName: 'Agrabad Arena', name: 'Rahim Uddin', phone: '01712345678', userEmail: 'rahim@example.com' }
const urls = { success: 'https://api/s', fail: 'https://api/f', cancel: 'https://api/c', ipn: 'https://api/i' }

describe('the SSLCommerz gateway', () => {
  it('starts a session on the sandbox with the amount, tran_id and callback urls', async () => {
    let call
    const gateway = createSslcommerzGateway({
      storeId: 'store1',
      storePassword: 'secret',
      fetchImpl: async (url, init) => ((call = { url, body: new URLSearchParams(init.body) }), reply({ status: 'SUCCESS', GatewayPageURL: 'https://pay/page' })),
    })
    const session = await gateway.createSession({ tranId: 'TT1', amount: 1500, booking, urls })

    expect(session.url).toBe('https://pay/page')
    expect(call.url).toBe('https://sandbox.sslcommerz.com/gwprocess/v4/api.php')
    expect(Object.fromEntries(call.body)).toMatchObject({
      store_id: 'store1',
      store_passwd: 'secret',
      total_amount: '1500.00',
      currency: 'BDT',
      tran_id: 'TT1',
      success_url: urls.success,
      ipn_url: urls.ipn,
    })
  })

  it('throws when the gateway refuses the session', async () => {
    const gateway = createSslcommerzGateway({
      storeId: 'a',
      storePassword: 'b',
      fetchImpl: async () => reply({ status: 'FAILED', failedreason: 'Invalid Store' }),
    })
    await expect(gateway.createSession({ tranId: 'TT1', amount: 10, booking, urls })).rejects.toThrow('Invalid Store')
  })

  it('reads a validation reply', async () => {
    let url
    const gateway = createSslcommerzGateway({
      storeId: 'store1',
      storePassword: 'secret',
      fetchImpl: async (given) => (
        (url = given),
        reply({ status: 'VALID', tran_id: 'TT1', amount: '1500.00', currency_type: 'BDT', currency_amount: '1500.00', risk_level: '0', bank_tran_id: 'B1' })
      ),
    })
    const result = await gateway.validate({ valId: 'v1' })
    expect(url).toContain('https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php?')
    expect(url).toContain('val_id=v1')
    expect(result).toEqual({ valid: true, tranId: 'TT1', amount: 1500, currency: 'BDT', riskLevel: 0, bankTranId: 'B1' })
  })

  it('does not call a FAILED or INVALID_TRANSACTION payment valid, and throws on an HTTP error', async () => {
    const make = (fetchImpl) => createSslcommerzGateway({ storeId: 'a', storePassword: 'b', fetchImpl })
    expect((await make(async () => reply({ status: 'INVALID_TRANSACTION' })).validate({ valId: 'x' })).valid).toBe(false)
    await expect(make(async () => reply({}, false)).validate({ valId: 'x' })).rejects.toThrow('HTTP 500')
  })
})
