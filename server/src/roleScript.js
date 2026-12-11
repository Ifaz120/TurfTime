import { connectDatabase, loadEnvFile, readConfig } from './config.js'

// Runs makeAdmin or removeAdmin from the command line: node src/<script>.js <email>
export async function runRoleScript(change, doneMessage) {
  const email = process.argv[2]
  if (!email) {
    console.error('Give the email address: npm run <command> -- someone@example.com')
    process.exit(1)
  }

  loadEnvFile()
  const connection = await connectDatabase(readConfig().mongodbUri)
  try {
    console.log(doneMessage(await change(connection, email)))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  } finally {
    await connection.close()
  }
}
