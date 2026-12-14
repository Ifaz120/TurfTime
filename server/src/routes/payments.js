import express, { Router } from 'express'
import { confirmPayment, releasePending } from '../payments.js'

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])

// What the payment gateway calls, and the browser lands on after paying (ADR-0007).
// None of it is signed in: a Player's browser is sent here by the gateway. So nothing here is
// believed. The success redirect and the IPN only tell us to ASK the gateway about a payment;
// confirmPayment does the asking and the checking. The gateway posts forms, not JSON.
export function paymentsRouter({ models, now, hub, notify, gateway, paymentUrls }) {
  const router = Router()
  router.use(express.urlencoded({ extended: false }))
  const deps = { models, now, hub, notify, gateway }

  // Whether Pay now can be offered at all
  router.get('/config', (_req, res) => {
    res.json({ online: Boolean(gateway) })
  })

  // Sends the browser back to the site, which asks the server for the Booking's real state
  async function sendToResult(res, tranId) {
    const booking = typeof tranId === 'string' && tranId ? await models.Booking.findOne({ tranId }, { _id: 1 }) : null
    const query = booking ? `?booking=${booking.id}` : ''
    res.redirect(303, `${paymentUrls.client}/payment/result${query}`)
  }

  router.post('/success', async (req, res) => {
    if (gateway) await confirmPayment(deps, { tranId: req.body?.tran_id, valId: req.body?.val_id })
    await sendToResult(res, req.body?.tran_id)
  })

  // Failed or cancelled at the gateway: the hours go back on sale at once
  for (const [path, reason] of [
    ['fail', 'The payment failed.'],
    ['cancel', 'The payment was cancelled.'],
  ]) {
    router.post(`/${path}`, async (req, res) => {
      const tranId = req.body?.tran_id
      if (typeof tranId === 'string' && tranId) await releasePending(deps, { tranId }, reason)
      await sendToResult(res, tranId)
    })
  }

  // The gateway's own server-to-server call, which still arrives if the Player closed the tab
  router.post('/ipn', async (req, res) => {
    if (gateway) await confirmPayment(deps, { tranId: req.body?.tran_id, valId: req.body?.val_id })
    res.status(200).send('OK')
  })

  // The stand-in for the gateway's hosted page; exists only with the fake gateway (local development)
  if (gateway?.fake) {
    router.get('/fake', async (req, res) => {
      const tranId = String(req.query.tran_id ?? '')
      const booking = await models.Booking.findOne({ tranId })
      if (!booking) return res.status(404).send('No such payment.')
      const form = (path, label, fields = '') =>
        `<form method="post" action="/api/payments/${path}"><input type="hidden" name="tran_id" value="${escapeHtml(tranId)}">${fields}<button>${label}</button></form>`
      res.type('html').send(`<!doctype html><meta charset="utf-8"><title>Fake gateway</title>
<body style="font-family:sans-serif;max-width:360px;margin:3rem auto">
<h1>Fake gateway</h1><p>Development only. No money moves.</p>
<p>${escapeHtml(booking.turfName)}: <strong>৳${booking.totalPrice}</strong></p>
${form('success', 'Pay', `<input type="hidden" name="val_id" value="fake-${escapeHtml(tranId)}"><input type="hidden" name="status" value="VALID">`)}
${form('fail', 'Fail the payment')}
${form('cancel', 'Cancel')}
</body>`)
    })
  }

  return router
}
