import { getModels } from './models.js'

// Builds every index, including the unique Slot index that stops double booking (ADR-0004).
// Call it before taking requests: if an index can't be created, this throws.
export async function prepareDatabase(connection) {
  for (const model of Object.values(getModels(connection))) {
    await model.syncIndexes()
  }
}
