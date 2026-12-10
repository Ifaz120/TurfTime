import { HttpError } from './errors.js'

function unauthenticated() {
  return new HttpError(401, 'UNAUTHENTICATED', 'Please sign in again to continue.')
}

// Checks the Firebase ID token in "Authorization: Bearer <token>", makes sure the
// user has a document (role defaults to player, ADR-0005) and sets req.user.
// verifyToken returns the token's claims, or throws for a missing, expired or forged token.
export function requireAuth({ verifyToken, User }) {
  return async (req, _res, next) => {
    const [scheme, token] = (req.get('Authorization') ?? '').split(' ')
    if (scheme !== 'Bearer' || !token) throw unauthenticated()

    let claims
    try {
      claims = await verifyToken(token)
    } catch {
      throw unauthenticated()
    }
    const user = { uid: claims.uid, email: claims.email ?? '', name: claims.name ?? '' }
    // Created on the first request only; later requests leave the document alone
    await User.updateOne({ uid: user.uid }, { $setOnInsert: user }, { upsert: true })
    req.user = user
    next()
  }
}
