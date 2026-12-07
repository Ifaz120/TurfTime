import { getModels } from './models.js'
import { starterTurfs } from './starterTurfs.js'

// Upserts the starter Turfs by id. Running it again changes nothing.
export async function seedTurfs(connection) {
  const { Turf } = getModels(connection)
  const result = await Turf.bulkWrite(
    starterTurfs.map(({ _id, active, ...details }) => ({
      updateOne: {
        filter: { _id },
        // Never reactivate a Turf an Admin has deactivated
        update: { $set: details, $setOnInsert: { active } },
        upsert: true,
      },
    })),
  )
  return { created: result.upsertedCount, updated: result.modifiedCount }
}
