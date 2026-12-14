import {
  formatChattogramDateTime,
  formatDate,
  formatHour,
  formatTaka,
  formatTimeRange,
  getCancellationCutoff,
} from '@turftime/shared'

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])

// Lines are [label, value]; one plain-text and one simple HTML version of the same email
function compose({ subject, intro, lines, outro = [] }) {
  const text = [intro, '', ...lines.map(([label, value]) => `${label}: ${value}`), '', ...outro, '', '— TurfTime'].join('\n')
  const html = `<div style="font-family:Arial,sans-serif;max-width:480px;line-height:1.5">
<p>${escapeHtml(intro)}</p>
<table cellpadding="4">${lines.map(([label, value]) => `<tr><td><strong>${escapeHtml(label)}</strong></td><td>${escapeHtml(value)}</td></tr>`).join('')}</table>
${outro.map((line) => `<p>${escapeHtml(line)}</p>`).join('')}
<p>— TurfTime</p></div>`
  return { subject, text, html }
}

function paymentNote(booking) {
  return booking.paymentStatus === 'paid'
    ? `Paid online: ${formatTaka(booking.paidAmount ?? booking.totalPrice)}. Nothing more to pay at the Turf.`
    : 'Payment is made at the Turf.'
}

function refundNote(booking) {
  return `You paid ${formatTaka(booking.totalPrice)} online, so a full refund is due to you. We refund by hand, so please allow a few days.`
}

function bookingLines(booking, turf) {
  return [
    ['Turf', booking.turfName],
    ['Location', turf?.location ?? 'See the TurfTime booking page'],
    ['Date', formatDate(booking.date)],
    ['Time', `${formatTimeRange(booking.startHour, booking.hours)} (Chattogram time)`],
  ]
}

export function bookingConfirmedEmail(booking, turf) {
  const hours = `${booking.hours} ${booking.hours === 1 ? 'hour' : 'hours'}`
  return compose({
    subject: `Booking confirmed: ${booking.turfName}, ${formatDate(booking.date)}`,
    intro: `Hi ${booking.name}, your Booking is confirmed.`,
    lines: [
      ...bookingLines(booking, turf),
      ['Length', hours],
      ['Total price', formatTaka(booking.totalPrice)],
      ['Cancel free until', `${formatChattogramDateTime(getCancellationCutoff(booking))} (Chattogram time)`],
    ],
    outro: [paymentNote(booking)],
  })
}

export function bookingCancelledEmail(booking, turf) {
  const byStaff = booking.cancelledBy === 'admin' || booking.cancelledBy === 'owner'
  const staffName = booking.cancelledBy === 'owner' ? booking.turfName : 'TurfTime'
  return compose({
    subject: `Booking cancelled: ${booking.turfName}, ${formatDate(booking.date)}`,
    intro: byStaff
      ? `Hi ${booking.name}, ${staffName} has cancelled your Booking.`
      : `Hi ${booking.name}, your Booking is cancelled and the hours are free again.`,
    lines: [...bookingLines(booking, turf), ...(byStaff ? [['Reason', booking.cancellationReason]] : [])],
    outro: booking.paymentStatus === 'refund_due' ? [refundNote(booking)] : [],
  })
}

export function bookingReminderEmail(booking, turf) {
  return compose({
    subject: `Reminder: ${booking.turfName} at ${formatHour(booking.startHour)}`,
    intro: `Hi ${booking.name}, your Booking starts in about 2 hours.`,
    lines: bookingLines(booking, turf),
    outro: [paymentNote(booking)],
  })
}

// A payment that came in after the hours were released (or was flagged): there is no Booking, and a refund is due
export function paymentLateEmail(booking, turf) {
  return compose({
    subject: `Payment received, but no Booking: ${booking.turfName}, ${formatDate(booking.date)}`,
    intro: `Hi ${booking.name}, we received your payment of ${formatTaka(booking.totalPrice)}, but the Booking could not be confirmed.`,
    lines: bookingLines(booking, turf),
    outro: [
      booking.refundNote ?? 'The hours were no longer held for you.',
      'A full refund is due to you. We refund by hand, so please allow a few days. Sorry for the trouble.',
    ],
  })
}
