import mongoose from 'mongoose'
import { SPORTS } from '@turftime/shared'

// Sends `id` instead of Mongo's `_id` and `__v`
function toClientJSON(schema) {
  schema.set('toJSON', {
    versionKey: false,
    transform(_doc, ret) {
      const { _id, ...rest } = ret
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
    description: { type: String, required: true },
    amenities: { type: [String], default: [] },
    // A Deactivated Turf is hidden from Players; Turfs are never deleted
    active: { type: Boolean, default: true },
  }),
)

// Models are registered on the given connection, so each app (and test) owns its own
export function getModels(connection) {
  return {
    Turf: connection.models.Turf ?? connection.model('Turf', turfSchema, 'turfs'),
  }
}
