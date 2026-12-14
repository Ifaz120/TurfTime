import { formatGatewayAmount } from '@turftime/shared'

// The one place that knows how a payment gateway is talked to (ADR-0007), like email.js for email.
// A gateway has two jobs:
//   createSession({ tranId, amount, booking, urls }) -> { url }   where to send the Player to pay
//   validate({ valId }) -> { valid, tranId, amount, currency, riskLevel, bankTranId }
//                                                         what the gateway itself says about a payment
// Changing provider means writing one new adapter here.

const SANDBOX_URL = 'https://sandbox.sslcommerz.com'
const LIVE_URL = 'https://securepay.sslcommerz.com'

// SSLCommerz: the sandbox by default. Going live means a live store id and password and `live: true`.
// Everything the gateway says is read from its own JSON replies, never from a redirect.
export function createSslcommerzGateway({ storeId, storePassword, live = false, fetchImpl = globalThis.fetch }) {
  const base = live ? LIVE_URL : SANDBOX_URL
  return {
    name: 'sslcommerz',

    async createSession({ tranId, amount, booking, urls }) {
      const form = new URLSearchParams({
        store_id: storeId,
        store_passwd: storePassword,
        total_amount: formatGatewayAmount(amount),
        currency: 'BDT',
        tran_id: tranId,
        success_url: urls.success,
        fail_url: urls.fail,
        cancel_url: urls.cancel,
        ipn_url: urls.ipn,
        shipping_method: 'NO',
        product_name: `${booking.turfName} booking`,
        product_category: 'Sports turf booking',
        product_profile: 'non-physical-goods',
        cus_name: booking.name,
        cus_email: booking.userEmail || 'player@turftime.example',
        cus_add1: 'Chattogram',
        cus_city: 'Chattogram',
        cus_country: 'Bangladesh',
        cus_phone: booking.phone,
      })
      const response = await fetchImpl(`${base}/gwprocess/v4/api.php`, { method: 'POST', body: form })
      const reply = await response.json().catch(() => null)
      if (!response.ok || reply?.status !== 'SUCCESS' || !reply.GatewayPageURL) {
        throw new Error(`SSLCommerz refused the payment session: ${reply?.failedreason ?? response.status}`)
      }
      return { url: reply.GatewayPageURL }
    },

    async validate({ valId }) {
      const query = new URLSearchParams({ val_id: valId, store_id: storeId, store_passwd: storePassword, v: '1', format: 'json' })
      const response = await fetchImpl(`${base}/validator/api/validationserverAPI.php?${query}`)
      if (!response.ok) throw new Error(`SSLCommerz validation failed with HTTP ${response.status}`)
      const reply = await response.json()
      return {
        valid: reply.status === 'VALID' || reply.status === 'VALIDATED',
        tranId: reply.tran_id,
        // The amount in the store's currency, which is what the Booking costs
        amount: Number(reply.currency_amount ?? reply.amount),
        currency: reply.currency_type ?? reply.currency,
        riskLevel: Number(reply.risk_level ?? 0),
        bankTranId: reply.bank_tran_id,
      }
    },
  }
}

// For local development and tests only: no money, no network. Its "gateway page" is served by
// our own API (routes/payments.js) and lets you pick pay, fail or cancel.
// A val_id is "fake-<tranId>" and is only good for a session this process created.
export function createFakeGateway({ apiUrl }) {
  const sessions = new Map() // tranId -> amount
  return {
    name: 'fake',
    fake: true,

    async createSession({ tranId, amount }) {
      sessions.set(tranId, Number(amount))
      return { url: `${apiUrl}/api/payments/fake?tran_id=${encodeURIComponent(tranId)}` }
    },

    async validate({ valId }) {
      const tranId = String(valId).replace(/^fake-/, '')
      const amount = sessions.get(tranId)
      if (amount === undefined) return { valid: false }
      return { valid: true, tranId, amount, currency: 'BDT', riskLevel: 0, bankTranId: `FAKE-${tranId}` }
    },
  }
}
