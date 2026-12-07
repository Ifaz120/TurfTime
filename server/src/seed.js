import { connectDatabase, loadEnvFile, readConfig } from './config.js'
import { seedTurfs } from './seedTurfs.js'

loadEnvFile()
const config = readConfig()
const connection = await connectDatabase(config.mongodbUri)

try {
  const { created, updated } = await seedTurfs(connection)
  console.log(`Starter Turfs seeded: ${created} created, ${updated} updated.`)
} finally {
  await connection.close()
}
