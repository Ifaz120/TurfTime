import { createApp } from './app.js'
import { connectDatabase, loadEnvFile, readConfig } from './config.js'
import { getModels } from './models.js'

loadEnvFile()
const config = readConfig()
const connection = await connectDatabase(config.mongodbUri)

// Build every index before taking requests; if one can't be created, stop
for (const model of Object.values(getModels(connection))) {
  await model.syncIndexes()
}

const app = createApp({
  connection,
  // Firebase token checks arrive with the bookings API
  verifyToken: async () => {
    throw new Error('Token verification is not set up yet')
  },
  now: () => new Date(),
  corsOrigins: config.corsOrigins,
})

app.listen(config.port, () => {
  console.log(`TurfTime API listening on http://localhost:${config.port}`)
})
