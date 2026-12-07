# Express and MongoDB backend, with Firebase Auth kept for sign-in

TurfTime moves its data off Firestore to an Express API backed by MongoDB. The browser no longer reads or writes the database directly: every Booking, Cancellation, Block and Turf change goes through the API, which enforces the rules that `firestore.rules` used to. Firebase Auth stays for sign-in (email/password and Google). The client sends its Firebase ID token with each request, and Express checks it with the Firebase Admin SDK before trusting the user's uid.

## Consequences

- `firestore.rules` and the Firestore SDK calls in the client go away. Server-side checks become Express code, which we can unit-test.
- Firestore's real-time listeners (`onSnapshot`) on the slot grid and My Bookings have no direct equivalent and need a replacement.
- Work that would have needed Cloud Functions (and the paid Blaze plan), such as emails and reminders, can run in Express.
- The app now has two things to deploy, the static client and the API, plus a MongoDB database.
