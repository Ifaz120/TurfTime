import mongoose from 'mongoose'
import { getCancellationCutoff, PAYMENT_METHODS, PAYMENT_STATES, ROLE_NAMES, ROLES, SPORTS } from '@turftime/shared'

// Sends `id` instead of Mongo's `_id` and `__v`, and leaves out the `hidden` fields
function toClientJSON(schema, hidden = []) {
  schema.set('toJSON', {
    versionKey: false,
    transform(_doc, ret) {
      const { _id, ...rest } = ret
      for (const field of hidden) delete rest[field]
      return { id: _id, ...rest }
    },
  })
  return schema
}

const turfSchema = toClientJSON(
  new mongoose.Schema({
    _id: { type: String, required: true }, // a fixed slug, like 'agrabad-arena'
    name: { type: String, required: true },
    location: { type: String, required: true },
    sports: { type: [{ type: String, enum: SPORTS }], required: true },
    image: { type: String, required: true },
    dayRate: { type: Number, required: true, min: 0 },
    peakRate: { type: Number, required: true, min: 0 },
    description: { type: String, default: '' },
    amenities: { type: [String], default: [] },
    // A Deactivated Turf is hidden from Players; Turfs are never deleted
    active: { type: Boolean, default: true },
    // Planned: the people who run this Turf, for a role still to be specified (it will get
    // its own glossary entry and ADR). Always empty for now, used by nothing, never sent.
    ownerIds: { type: [String], default: [], select: false },
  }),
  ['ownerIds'],
)

const bookingSchema = new mongoose.Schema(
  {
    turfId: { type: String, required: true },
    turfName: { type: String, required: true }, // a copy, so history survives a rename
    sport: { type: String, enum: SPORTS, required: true },
    date: { type: String, required: true }, // YYYY-MM-DD, Chattogram date
    startHour: { type: Number, required: true },
    hours: { type: Number, required: true },
    totalPrice: { type: Number, required: true }, // always calculated by the server
    name: { type: String, required: true },
    phone: { type: String, required: true },
    teamName: { type: String, required: true },
    players: { type: Number, required: true },
    userId: { type: String, required: true, index: true },
    userEmail: { type: String, default: '' },
    // 'pending' is a Pay-now Booking holding its Slots until paid or its hold runs out (ADR-0007)
    status: { type: String, enum: ['pending', 'confirmed', 'cancelled'], default: 'confirmed' },
    // 'system' is a Pending Booking released because payment failed, was cancelled or timed out
    cancelledBy: { type: String, enum: [ROLES.player, ROLES.owner, ROLES.admin, 'system'] },
    cancelledAt: { type: Date },
    // Set only when an Admin or Turf owner cancels; shown to the Player
    cancellationReason: { type: String },
    paymentMethod: { type: String, enum: Object.values(PAYMENT_METHODS), default: PAYMENT_METHODS.venue },
    paymentStatus: { type: String, enum: Object.values(PAYMENT_STATES), default: PAYMENT_STATES.unpaid },
    // Pending only: when the held Slots are released if still unpaid
    holdExpiresAt: { type: Date },
    // The gateway's id for this payment attempt; random, so the callbacks can't be guessed
    tranId: { type: String },
    // Set from the gateway's validated reply, never from a redirect
    valId: { type: String },
    bankTranId: { type: String },
    paidAmount: { type: Number },
    paidAt: { type: Date },
    // Why a payment is Refund due, when it isn't just a cancellation
    refundNote: { type: String },
    refundedAt: { type: Date },
    refundedBy: { type: String }, // the Admin's uid
    // Set just before the Reminder email is sent, so each Booking gets at most one
    reminderSentAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)
// For the Admin's day schedule and totals, which look Bookings up by date
bookingSchema.index({ date: 1, turfId: 1 })
// Gateway callbacks find a Booking by its payment attempt
bookingSchema.index({ tranId: 1 }, { unique: true, partialFilterExpression: { tranId: { $type: 'string' } } })
// The hold sweeper looks for expired Pending Bookings
bookingSchema.index({ status: 1, holdExpiresAt: 1 })
bookingSchema.set('toJSON', {
  versionKey: false,
  transform(_doc, ret) {
    const { _id, ...rest } = ret
    // The gateway's ids stay on the server: clients only need the payment state
    delete rest.tranId
    delete rest.valId
    delete rest.bankTranId
    return { id: String(_id), ...rest, cancellationCutoff: getCancellationCutoff(ret) }
  },
})

const userSchema = new mongoose.Schema({
  uid: { type: String, required: true, unique: true },
  email: { type: String, default: '' },
  name: { type: String, default: '' },
  phone: { type: String, default: '' }, // optional; pre-fills the booking form
  role: { type: String, enum: ROLE_NAMES, default: ROLES.player },
})

// Hours an Admin took off sale, with a reason. Each hour also has a Slot of kind 'block'.
// Only Admins see these; Players see the hours as Unavailable, nothing more.
const blockSchema = toClientJSON(
  new mongoose.Schema(
    {
      turfId: { type: String, required: true },
      date: { type: String, required: true }, // YYYY-MM-DD, Chattogram date
      startHour: { type: Number, required: true },
      hours: { type: Number, required: true },
      reason: { type: String, required: true },
      createdBy: { type: String, required: true }, // the Admin's uid
    },
    { timestamps: { createdAt: true, updatedAt: false } },
  ),
)
blockSchema.index({ date: 1, turfId: 1 })

// A Player's Review of a Turf. Never deleted: an Admin can hide it (a Hidden Review).
// The reviewer's name is looked up when read, never stored here.
const reviewSchema = new mongoose.Schema({
  turfId: { type: String, required: true },
  userId: { type: String, required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  text: { type: String, default: '' },
  hidden: { type: Boolean, default: false },
  hiddenBy: { type: String }, // the Admin's uid
  hiddenAt: { type: Date },
  createdAt: { type: Date, required: true },
  updatedAt: { type: Date, required: true }, // the last time the author wrote it; hiding doesn't change it
})
// One Review per Player per Turf
reviewSchema.index({ turfId: 1, userId: 1 }, { unique: true })
// The public list: a Turf's visible Reviews, newest first
reviewSchema.index({ turfId: 1, hidden: 1, updatedAt: -1 })

// What holds a Slot: a Player's Booking or an Admin's Block
export const SLOT_KINDS = { booking: 'booking', block: 'block' }

// One document per taken hour. The unique index is what stops double booking (ADR-0004).
// Never send these to clients: they hold user ids.
const slotSchema = new mongoose.Schema({
  turfId: { type: String, required: true },
  date: { type: String, required: true }, // YYYY-MM-DD, Chattogram date
  hour: { type: Number, required: true },
  kind: { type: String, enum: Object.values(SLOT_KINDS), required: true },
  bookingId: { type: mongoose.Schema.Types.ObjectId },
  userId: { type: String },
  blockId: { type: mongoose.Schema.Types.ObjectId },
})
slotSchema.index({ turfId: 1, date: 1, hour: 1 }, { unique: true })

// Models are registered on the given connection, so each app (and test) owns its own
export function getModels(connection) {
  return {
    Turf: connection.models.Turf ?? connection.model('Turf', turfSchema, 'turfs'),
    Slot: connection.models.Slot ?? connection.model('Slot', slotSchema, 'slots'),
    Booking: connection.models.Booking ?? connection.model('Booking', bookingSchema, 'bookings'),
    Block: connection.models.Block ?? connection.model('Block', blockSchema, 'blocks'),
    Review: connection.models.Review ?? connection.model('Review', reviewSchema, 'reviews'),
    User: connection.models.User ?? connection.model('User', userSchema, 'users'),
  }
}
