import mongoose from 'mongoose'

// Loads server/.env if there is one. Variables already set in the environment win.
export function loadEnvFile() {
  try {
    process.loadEnvFile(new URL('../.env', import.meta.url))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

export function readConfig(env = process.env) {
  if (!env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not set. Copy server/.env.example to server/.env and fill it in.')
  }
  return {
    mongodbUri: env.MONGODB_URI,
    port: Number(env.PORT) || 4000,
    corsOrigins: (env.CLIENT_ORIGIN ?? 'http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  }
}

export async function connectDatabase(uri) {
  return mongoose.createConnection(uri).asPromise()
}
