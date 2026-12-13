import { createApp } from './app.js'
import { connectDatabase, loadEnvFile, readConfig, requireFirebaseProjectId } from './config.js'
import { prepareDatabase } from './database.js'
import { createEmailSender } from './email.js'
import { createFirebaseVerifier } from './firebase.js'

loadEnvFile()
const config = readConfig()
const verifyToken = createFirebaseVerifier(requireFirebaseProjectId(config))
const connection = await connectDatabase(config.mongodbUri)

// Build every index before taking requests; if one can't be created, stop
await prepareDatabase(connection)

const app = createApp({
  connection,
  verifyToken,
  now: () => new Date(),
  emailSender: createEmailSender(config.email),
  jobsSecret: config.jobsSecret,
  corsOrigins: config.corsOrigins,
})

app.listen(config.port, () => {
  console.log(`TurfTime API listening on http://localhost:${config.port}`)
})
