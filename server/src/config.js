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
    firebaseProjectId: env.FIREBASE_PROJECT_ID, // only the API needs it, not the seed script
    port: Number(env.PORT) || 4000,
    // Both Gmail values are needed to send email; without them emails are only logged
    email:
      env.GMAIL_USER && env.GMAIL_APP_PASSWORD
        ? {
            user: env.GMAIL_USER,
            appPassword: env.GMAIL_APP_PASSWORD,
            fromName: env.EMAIL_FROM_NAME || 'TurfTime',
          }
        : null,
    // Online payment (ADR-0007). Real SSLCommerz sandbox credentials turn it on; PAYMENT_GATEWAY=fake
    // is a development stand-in with no money. With neither, Pay now is off.
    payments:
      env.SSLCOMMERZ_STORE_ID && env.SSLCOMMERZ_STORE_PASSWORD
        ? { storeId: env.SSLCOMMERZ_STORE_ID, storePassword: env.SSLCOMMERZ_STORE_PASSWORD }
        : null,
    fakePayments: env.PAYMENT_GATEWAY === 'fake',
    // Where the gateway posts back to: this API's own public address
    apiPublicUrl: (env.API_PUBLIC_URL || `http://localhost:${Number(env.PORT) || 4000}`).trim().replace(/\/+$/, ''),
    // Authorises the reminders job; without it the job is switched off
    jobsSecret: env.JOBS_SECRET || '',
    corsOrigins: (env.CLIENT_ORIGIN ?? 'http://localhost:5173')
      .split(',')
      // Browsers send an origin with no trailing slash, so a pasted "https://x.vercel.app/" must lose it
      .map((origin) => origin.trim().replace(/\/+$/, ''))
      .filter(Boolean),
  }
}

export async function connectDatabase(uri) {
  return mongoose.createConnection(uri).asPromise()
}

export function requireFirebaseProjectId(config) {
  if (!config.firebaseProjectId) {
    throw new Error(
      'FIREBASE_PROJECT_ID is not set. Use the same value as VITE_FIREBASE_PROJECT_ID in client/.env.',
    )
  }
  return config.firebaseProjectId
}
