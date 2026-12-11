import { getModels } from './models.js'
import { starterTurfs } from './starterTurfs.js'

// Adds any starter Turf that is missing, by id. Running it again changes nothing,
// and it never undoes an Admin's edits or reactivates a Turf they deactivated.
export async function seedTurfs(connection) {
  const { Turf } = getModels(connection)
  const result = await Turf.bulkWrite(
    starterTurfs.map(({ _id, ...details }) => ({
      updateOne: {
        filter: { _id },
        update: { $setOnInsert: details },
        upsert: true,
      },
    })),
  )
  return { created: result.upsertedCount, updated: result.modifiedCount }
}
