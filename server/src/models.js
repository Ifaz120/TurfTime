import mongoose from 'mongoose'
import { getCancellationCutoff, ROLE_NAMES, ROLES, SPORTS } from '@turftime/shared'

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
    status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed' },
    cancelledBy: { type: String, enum: ['player', 'admin'] },
    cancelledAt: { type: Date },
    // Set only when an Admin cancels; shown to the Player
    cancellationReason: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)
bookingSchema.set('toJSON', {
  versionKey: false,
  transform(_doc, ret) {
    const { _id, ...rest } = ret
    return { id: String(_id), ...rest, cancellationCutoff: getCancellationCutoff(ret) }
  },
})

const userSchema = new mongoose.Schema({
  uid: { type: String, required: true, unique: true },
  email: { type: String, default: '' },
  name: { type: String, default: '' },
  role: { type: String, enum: ROLE_NAMES, default: ROLES.player },
})

// One document per taken hour. The unique index is what stops double booking (ADR-0004).
// Never send these to clients: they hold user ids.
const slotSchema = new mongoose.Schema({
  turfId: { type: String, required: true },
  date: { type: String, required: true }, // YYYY-MM-DD, Chattogram date
  hour: { type: Number, required: true },
  kind: { type: String, enum: ['booking', 'block'], required: true },
  bookingId: { type: mongoose.Schema.Types.ObjectId },
  userId: { type: String },
})
slotSchema.index({ turfId: 1, date: 1, hour: 1 }, { unique: true })

// Models are registered on the given connection, so each app (and test) owns its own
export function getModels(connection) {
  return {
    Turf: connection.models.Turf ?? connection.model('Turf', turfSchema, 'turfs'),
    Slot: connection.models.Slot ?? connection.model('Slot', slotSchema, 'slots'),
    Booking: connection.models.Booking ?? connection.model('Booking', bookingSchema, 'bookings'),
    User: connection.models.User ?? connection.model('User', userSchema, 'users'),
  }
}
