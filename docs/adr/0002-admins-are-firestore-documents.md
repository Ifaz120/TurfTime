---
status: superseded by ADR-0005
---

# Admins are `admins/{uid}` documents, not custom claims

A user is an Admin when a document exists at `admins/{their uid}`, created by hand in the Firebase console, and `firestore.rules` checks it with `exists()`. We chose this over Firebase Auth custom claims because claims can only be set through the Admin SDK with a service-account key, which means a backend or a local script. A document works on the free Spark plan, and an Admin can be granted or revoked in seconds.

## Consequences

- Every Admin check in the rules costs one document read.
- Players must never be able to write to `admins/`: the rules deny all client writes to it.
- The client works out whether you're an Admin by reading your own `admins/{uid}` document, and only uses that to show or hide UI. The rules do the real enforcement.
