import { createApp } from './app.js'
import { connectDatabase, loadEnvFile, readConfig, requireFirebaseProjectId } from './config.js'
import { prepareDatabase } from './database.js'
import { createEmailSender } from './email.js'
import { createFirebaseVerifier } from './firebase.js'
import { createFakeGateway, createSslcommerzGateway } from './gateway.js'

loadEnvFile()
const config = readConfig()
const verifyToken = createFirebaseVerifier(requireFirebaseProjectId(config))
const connection = await connectDatabase(config.mongodbUri)

// Build every index before taking requests; if one can't be created, stop
await prepareDatabase(connection)

const gateway = config.payments
  ? createSslcommerzGateway(config.payments)
  : config.fakePayments
    ? createFakeGateway({ apiUrl: config.apiPublicUrl })
    : null
console.log(`Online payment: ${gateway ? gateway.name : 'off'}`)

const app = createApp({
  connection,
  verifyToken,
  now: () => new Date(),
  emailSender: createEmailSender(config.email),
  jobsSecret: config.jobsSecret,
  gateway,
  paymentUrls: { api: config.apiPublicUrl, client: config.corsOrigins[0] },
  corsOrigins: config.corsOrigins,
})

// Frees expired Pay-now holds even when nobody is reading, so open slot grids catch up
setInterval(() => app.locals.releaseHolds().catch((error) => console.error('Could not release holds:', error)), 60_000).unref()

app.listen(config.port, () => {
  console.log(`TurfTime API listening on http://localhost:${config.port}`)
})
