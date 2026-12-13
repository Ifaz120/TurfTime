import { ROLE_LABELS, ROLES } from '@turftime/shared'
import { forbidden, HttpError } from './errors.js'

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
    const fromToken = { uid: claims.uid, email: claims.email ?? '', name: claims.name ?? '' }
    // Created on the first request only; later requests leave the document alone.
    // Read back on every request, so a role change applies to the very next one (ADR-0005).
    const user = await User.findOneAndUpdate(
      { uid: fromToken.uid },
      { $setOnInsert: fromToken },
      { upsert: true, new: true, lean: true },
    )
    // Documents made before roles existed have none: they are Players
    req.user = { uid: user.uid, email: user.email, name: user.name, phone: user.phone ?? '', role: user.role ?? ROLES.player }
    next()
  }
}

// Lets through only callers whose role is one of `roles`; use after requireAuth.
// The error names the roles needed, so it stays right when more roles are added:
// requireRole('admin') refuses with 403 NOT_ADMIN, "Only TurfTime Admins can do this."
export function requireRole(...roles) {
  const code = `NOT_${roles.join('_OR_').toUpperCase()}`
  const message = `Only TurfTime ${roles.map((role) => ROLE_LABELS[role]).join(' or ')} can do this.`
  return (req, _res, next) => {
    if (!roles.includes(req.user.role)) throw forbidden(code, message)
    next()
  }
}
