import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'

// Checks Firebase ID tokens. Only the project id is needed: the Admin SDK checks the
// signature against Google's public keys, so no service-account key is involved.
export function createFirebaseVerifier(projectId) {
  const auth = getAuth(initializeApp({ projectId }))
  return async (token) => {
    const decoded = await auth.verifyIdToken(token)
    return { uid: decoded.uid, email: decoded.email, name: decoded.name }
  }
}
