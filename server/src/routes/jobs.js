import { timingSafeEqual } from 'node:crypto'
import { Router } from 'express'
import { addDays, getBookingStart, getChattogramToday, HOUR_MS } from '@turftime/shared'
import { HttpError } from '../errors.js'
import { EMAIL_KINDS, sendBookingEmail } from '../notifications.js'

export const REMINDER_LEAD_HOURS = 2

function isSecret(given, secret) {
  if (!secret) return false // no secret set: the job is switched off
  const a = Buffer.from(given)
  const b = Buffer.from(secret)
  return a.length === b.length && timingSafeEqual(a, b)
}

// Called on a schedule (a GitHub Actions workflow, which also wakes the sleeping free-tier server).
// Not for browsers: it is authorised by a Bearer secret, not a Firebase sign-in.
export function jobsRouter({ models, now, emailSender, jobsSecret, releaseHolds }) {
  const { Booking } = models
  const router = Router()

  router.use((req, _res, next) => {
    const [scheme, given] = (req.get('Authorization') ?? '').split(' ')
    if (scheme !== 'Bearer' || !given || !isSecret(given, jobsSecret)) {
      throw new HttpError(401, 'UNAUTHENTICATED', 'Missing or wrong jobs secret.')
    }
    next()
  })

  // Emails a Reminder for each Booking that starts within the next 2 hours, is not cancelled,
  // has none sent yet, and was made more than 2 hours before Start (it just got a confirmation).
  router.post('/send-reminders', async (_req, res) => {
    // The same scheduled call also frees any Pay-now holds that ran out
    const released = await releaseHolds()
    const currentTime = now()
    const leadMs = REMINDER_LEAD_HOURS * HOUR_MS
    const windowEnd = new Date(currentTime.getTime() + leadMs)
    // A Start in the next 2 hours is today or, near midnight, tomorrow in Chattogram
    const today = getChattogramToday(currentTime)
    const candidates = await Booking.find({
      status: 'confirmed',
      reminderSentAt: { $exists: false },
      date: { $in: [today, addDays(today, 1)] },
    })

    const due = candidates.filter((booking) => {
      const start = getBookingStart(booking)
      const madeEarlyEnough = booking.createdAt.getTime() <= start.getTime() - leadMs
      return start > currentTime && start <= windowEnd && madeEarlyEnough
    })

    let sent = 0
    for (const booking of due) {
      // Claim it first, only if still unclaimed, so overlapping runs never send twice
      const claim = await Booking.updateOne(
        { _id: booking._id, reminderSentAt: { $exists: false } },
        { $set: { reminderSentAt: currentTime } },
      )
      if (claim.modifiedCount !== 1) continue
      if (await sendBookingEmail({ models, emailSender }, EMAIL_KINDS.reminder, booking)) sent += 1
    }
    res.json({ sent, released })
  })

  return router
}
