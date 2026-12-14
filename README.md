# TurfTime

A football and cricket turf slot booking app for Chattogram, Bangladesh. Built as a university
class assignment with React, Express, MongoDB and Firebase Authentication.

## Features

- Sign up and log in with email/password or Google
- Three turfs, with a filter by sport
- Anyone can see a turf's slot grid; booking needs an account
- Booking for today and the following 6 days, in hourly slots from 6 AM to midnight
- Live slot grid: a slot turns Booked within a second when someone else books it, and Open again
  when they cancel
- 1 to 3 hour bookings, checked on the server: no booked hours, past hours or running past midnight
- Day and peak pricing, worked out by the server, with a live price breakdown
- Two people can never book the same hour, even at the same instant
- My Bookings: Upcoming, Past and Cancelled tabs
- Cancellation up to 6 hours before a booking starts, enforced by the server; each booking shows
  until when it can be cancelled
- Every time is Chattogram time (UTC+6), whatever timezone your device is in
- Rules & FAQ page, 404 page, light and dark mode, toasts, mobile-friendly layout

## Tech stack

An npm workspaces monorepo:

- `client`: React 19 (JavaScript), Vite, Tailwind CSS 4, shadcn/ui, React Router, Firebase 12
  (Authentication only), Sonner, Lucide icons.
- `server`: Express 5 and Mongoose on MongoDB Atlas. It owns all the data and enforces the rules;
  it checks Firebase sign-in tokens with the Firebase Admin SDK
  (`docs/adr/0003-express-and-mongodb-backend.md`).
- `shared`: the domain rules both sides use: Chattogram-time helpers, the cancellation cutoff,
  pricing, booking-range checks, booking-detail validation and formatting
  (`docs/adr/0001-all-times-are-chattogram-time.md`).

You need **Node.js 22.12 or newer**.

The words used in the code and this README (Turf, Slot, Open, Booking, Cancellation cutoff and so
on) are defined in `GLOSSARY.md`. Past design decisions are in `docs/adr/`.

## Setting up from scratch

### 1. Firebase Authentication

1. Go to <https://console.firebase.google.com> and sign in with a Google account.
2. Click **Create a project**, name it (for example `turftime`) and finish the steps.
   Google Analytics is not needed.
3. **Register a web app:** on the project page click the **Web** icon (`</>`), give it a nickname
   and click **Register app**. Firebase shows a `firebaseConfig` object.
4. **Copy the config into `client/.env`:** run `cp client/.env.example client/.env`, then fill in:

   | `.env` name | `firebaseConfig` key |
   | --- | --- |
   | `VITE_FIREBASE_API_KEY` | `apiKey` |
   | `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
   | `VITE_FIREBASE_PROJECT_ID` | `projectId` |
   | `VITE_FIREBASE_STORAGE_BUCKET` | `storageBucket` |
   | `VITE_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
   | `VITE_FIREBASE_APP_ID` | `appId` |

   Write the values without quotes or commas. Leave `VITE_API_URL` empty for local development.
5. **Turn on sign-in:** open **Authentication** → **Get started** → **Sign-in method**.
   Enable **Email/Password**. Then enable **Google**, choose a support email and save.

Firestore is not used: there is no database to create in Firebase.

### 2. MongoDB Atlas

1. Create a free account at <https://www.mongodb.com/atlas> and create a free **M0** cluster.
   Atlas is required: a plain local `mongod` has no replica set, so transactions don't work
   (`docs/adr/0004-slot-documents-with-unique-index.md`).
2. Under **Database Access** add a database user. Under **Network Access** add
   `0.0.0.0/0` (allow access from anywhere), which the free Render tier needs anyway, and wait
   until it shows Active.
3. Click **Connect** → **Drivers** and copy the connection string.
4. Run `cp server/.env.example server/.env` and fill it in:
   - `MONGODB_URI`: the connection string, with your password, and the database name `turftime`
     right after `mongodb.net/` (before any `?`). Without it the data goes into a database called
     `test`.
   - `FIREBASE_PROJECT_ID`: the same value as `VITE_FIREBASE_PROJECT_ID` in `client/.env`. It's
     not a secret: the server only uses it to check sign-in tokens.

If `npm run seed` can't connect once the Network Access entry is Active, your network may block
port 27017 (common on university Wi-Fi). Try a phone hotspot.

### 3. Run it locally

```bash
npm install
npm run seed   # adds any starter Turf that's missing; never undoes an Admin's edits
npm run dev    # starts the API (port 4000) and the client (usually http://localhost:5173)
```

In development `VITE_API_URL` stays empty: Vite forwards `/api` to the server on port 4000.
The server builds its database indexes before it accepts requests, including the unique index
that stops double booking, and stops if it can't.

If something's wrong:

- A blank page and `auth/invalid-api-key` in the console: `client/.env` isn't filled in.
- "Turfs could not be loaded": the server isn't running. It stops at startup, with a message, if
  `server/.env` is missing a value.

**Trying it on a phone:** run `npm run dev -w client -- --host` and open the "Network" address on a
phone on the same Wi-Fi. Email login works. For Google login, Firebase also requires the address to
be listed under Authentication → Settings → Authorized domains, and Google pop-ups generally need a
properly hosted HTTPS site.

### 4. Tests and checks

All from the repo root:

| Command | What it does |
| --- | --- |
| `npm test` | The shared module's tests (run in New York time, to prove nothing depends on the host's timezone) and the API tests. The API tests start a throwaway MongoDB replica set, downloaded on the first run. |
| `npm run lint` | Lints the client |
| `npm run make-admin -- someone@example.com` | Makes that person an Admin. They must have signed in once. Takes effect on their next request |
| `npm run remove-admin -- someone@example.com` | Takes Admin away again |
| `npm run build` | Builds the client |

## Deploying

Production runs in three places: the client on **Vercel**, the API on **Render**'s free tier as a
long-running Node service, and the data on **MongoDB Atlas**.

### The setup wizard

```bash
bash scripts/setup-production.sh
```

It walks you through every step only you can do, opening each page and saying what to click: the
Firebase project ID and sign-in methods, Atlas access and the connection string, seeding, Vercel's
Firebase variables, creating the Render service with its environment variables, pointing Vercel at
the API, Firebase's authorized domains, and a final end-to-end check. It checks that the API
answers, accepts the site's origin and refuses requests without sign-in. It saves what it collects: the connection string and project ID in `server/.env`, and the
public Vercel and Render URLs in `deploy.local` (git ignores both). Run it again any time: values
already saved are offered as defaults.

### The settings, for reference

**Render** (New → Web Service, from this repository):

| Setting | Value |
| --- | --- |
| Branch | `main` |
| Root Directory | empty (npm must install from the repo root to link `@turftime/shared`) |
| Build Command | `npm ci` |
| Start Command | `npm start -w server` |
| Instance Type | Free |
| Health Check Path | `/api/turfs` |
| `MONGODB_URI` | the Atlas connection string |
| `FIREBASE_PROJECT_ID` | your Firebase project ID |
| `CLIENT_ORIGIN` | the Vercel URL, like `https://turftime.vercel.app` (comma-separate several) |
| `NODE_VERSION` | `22` |

Don't set `PORT`: Render provides it.

**Vercel:** Root Directory `client`, the six `VITE_FIREBASE_*` variables, and `VITE_API_URL` set to
the Render URL with no trailing slash. Vite reads the variables only while building, so redeploy
after changing them.

**Firebase:** add the Vercel domain under Authentication → Settings → Authorized domains, or Google
sign-in fails on the live site.

**Cold starts:** Render's free tier sleeps after 15 minutes without requests. The next request then
takes about 30–50 seconds while it wakes up; the app shows its normal loading state meanwhile. Open
the site a minute before a demo. Free services in one Render workspace share 750 hours a month;
a sleeping service uses none.

## Folder structure

```
client/
  src/
    main.jsx          entry point (router + auth provider)
    App.jsx           routes and theme
    index.css         Tailwind, colours, dark mode
    components/       our reusable components
    components/ui/    shadcn/ui components
    components/admin/ the Admin dashboard sections
    pages/            one file per page
    context/          AuthContext.jsx: sign-in state and ID tokens for the API
    firebase/         config.js: Firebase Authentication
    lib/              API client, data hooks (Turfs, live availability), sign-in validation, small hooks
  .env.example        the client's environment variables
server/
  src/
    app.js            createApp(): the Express API, with its database, token verifier and clock injected
    index.js          starts the API: reads the config, connects, builds indexes, then listens
    config.js         reads server/.env and the environment
    database.js       builds every index, including the unique Slot index, before requests are taken
    firebase.js       checks Firebase ID tokens with the Admin SDK
    auth.js           sign-in middleware: checks the token and creates the user document
    errors.js         the { error: { code, message } } responses
    live.js           Server-Sent Events for the live slot grid
    models.js         Mongoose models: Turf, Booking, Block, Slot, User
    roles.js          makeAdmin / removeAdmin, used by the make-admin and remove-admin scripts
    cancellation.js   cancelBooking: the one Cancellation (transaction and live update), for Players and Admins
    routes/           turfs.js (Turfs, availability), bookings.js (book, My Bookings, cancel),
                      me.js (who am I), admin.js (the Admin gate, with one router per
                      resource behind it: adminBookings.js, adminTurfs.js, adminBlocks.js,
                      adminStats.js)
    seed.js           npm run seed, using seedTurfs.js and the data in starterTurfs.js
  test/               Vitest + Supertest tests against createApp
  .env.example        the server's environment variables
shared/
  src/                Chattogram time, cutoff, pricing, range checks, Block rules, booking-detail validation, formatting
  test/               Vitest tests, run in New York time
scripts/
  setup-production.sh the deployment setup wizard
```

## API

Errors always have the shape `{ "error": { "code", "message" } }`, with a message the app shows
as-is; a 400 for a Booking also has `fields`, a message per invalid field. A 409 may carry more,
like the clashing `hours` of `SLOTS_TAKEN`.

| Endpoint | Who | What |
| --- | --- | --- |
| `GET /api/turfs` | anyone | The active Turfs |
| `GET /api/turfs/:turfId` | anyone | One Turf, or 404 |
| `GET /api/turfs/:turfId/availability?date=YYYY-MM-DD` | anyone | `bookedHours` and `unavailableHours` (Blocked) for that date; no Player data, Block reasons or ids. 400 outside the 7-day window |
| `GET /api/turfs/:turfId/availability/stream?date=YYYY-MM-DD` | anyone | Server-Sent Events: an `availability` event whenever a Booking, Cancellation or Block changes those hours |
| `POST /api/bookings` | signed in | Books 1–3 hours. The server sets the price. `payment: "online"` makes a Pending Booking and returns `paymentUrl` (503 `PAYMENTS_UNAVAILABLE` if off). 400 with field messages, or 409 `SLOT_TAKEN` (the message says whether someone booked it or it's unavailable) |
| `GET /api/bookings/mine` | signed in | Your own Bookings |
| `GET /api/bookings/:id` | signed in | One of your own Bookings (the payment result page uses it) |
| `GET /api/payments/config` | public | `{ online }`: whether Pay now is on |
| `POST /api/payments/success`, `/fail`, `/cancel`, `/ipn` | the gateway | Form posts from SSLCommerz. Only triggers: the server validates the payment itself (ADR-0007) |
| `GET /api/admin/bookings/refunds` | Admin | Bookings whose online payment must be refunded by hand |
| `POST /api/admin/bookings/:id/refunded` | Admin | Marks a Refund due as paid back |
| `POST /api/bookings/:id/cancel` | signed in | Cancels before the cutoff. 403 `CANCELLATION_CLOSED` from 6 hours before Start, 409 `ALREADY_CANCELLED`, 404 for anyone else's Booking |
| `GET /api/me` | signed in | Your uid, email, name and role (`player` or `admin`) |
| `GET /api/admin/bookings?date=YYYY-MM-DD&turfId=` | Admin | Every Booking on a date (past dates too), cancelled ones included, with contact details, sorted by Turf id then start hour. `turfId` is optional. 400 `INVALID_DATE` |
| `POST /api/admin/bookings/:id/cancel` | Admin | Cancels any Booking before its Start, past the Cancellation cutoff, with `{ reason }` (required, up to 200 characters) that the Player sees. 400 `INVALID_REASON`, 403 `BOOKING_STARTED`, 409 `ALREADY_CANCELLED`, 404 for an unknown Booking |
| `GET /api/admin/turfs` | Admin | Every Turf, deactivated ones too |
| `POST /api/admin/turfs` | Admin | Adds a Turf. Its id is made from the name and never changes. 400 `INVALID_TURF` with a message per field, 409 `TURF_EXISTS` if the id is taken |
| `PATCH /api/admin/turfs/:id` | Admin | Edits any detail except the id; `{ active: false }` deactivates and `{ active: true }` reactivates. Existing Bookings keep their price and Turf name. 400 `INVALID_TURF` per field, 404 for an unknown Turf. There is no delete |
| `GET /api/admin/blocks?date=YYYY-MM-DD&turfId=` | Admin | The Blocks on a date, with reasons, sorted by Turf id then start hour. `turfId` is optional. 400 `INVALID_DATE` |
| `POST /api/admin/blocks` | Admin | Takes hours off sale: `{ turfId, date, startHour, hours, reason }`, or `{ turfId, date, wholeDay: true, reason }` for opening (or, today, the next hour) to midnight. Any date from today on, only hours that haven't started, so a new Block can always be removed; reason up to 200 characters. 400 `INVALID_BLOCK` per field, 409 `SLOTS_TAKEN` with the clashing `hours`, booked or Blocked |
| `DELETE /api/admin/blocks/:id` | Admin | Removes a Block before its first hour begins, freeing its hours: 204. 403 `BLOCK_STARTED` after, 404 for an unknown Block |
| `GET /api/admin/stats?from=YYYY-MM-DD&to=YYYY-MM-DD` | Admin | Totals per Turf from `from` to `to` (both counted, at most 366 days), worked out with MongoDB aggregation: `bookings`, `bookedHours` and `expectedRevenue` (cancelled Bookings left out), `blockedHours`, `openHours` (18 a day, less Blocked hours) and `occupancy` (booked ÷ open hours, `null` with no open hours). Lists active Turfs and Deactivated ones with Bookings (not cancelled) in the range, marked by `active`, plus a `total` that sums them; its `occupancy` is all booked hours over all open hours. Every listed Turf counts as open the whole range. 400 `INVALID_RANGE` |

Signed-in requests send the Firebase ID token as `Authorization: Bearer <token>`.
Everything under `/api/admin` also needs the Admin role, checked on every request: 403 `NOT_ADMIN`
otherwise. To make the first Admin against the live database, run `npm run make-admin` on your own
computer with `server/.env` pointing at Atlas.

## Data

MongoDB collections:

- `turfs`: `_id` (a fixed slug like `agrabad-arena`), `name`, `location`, `sports`, `image`,
  `dayRate`, `peakRate`, `description` (optional), `amenities`, `active`, and `ownerIds` (empty
  and unused, kept for a planned role that runs single Turfs; never sent by the API).
- `bookings`: `turfId`, `turfName`, `sport`, `date` (`YYYY-MM-DD`, Chattogram date), `startHour`,
  `hours`, `totalPrice`, `name`, `phone`, `teamName`, `players`, `userId`, `userEmail`,
  `status` (`confirmed` or `cancelled`), `cancelledBy` (`player` or `admin`), `cancelledAt`,
  `cancellationReason` (Admin Cancellations only), `createdAt`.
  Cancelled Bookings are kept as history.
- `blocks`: `turfId`, `date`, `startHour`, `hours`, `reason`, `createdBy` (the Admin's uid),
  `createdAt`. Removing a Block deletes it; Blocks that have started stay.
- `slots`: one document per taken hour (`turfId`, `date`, `hour`, `kind` (`booking` or `block`),
  `bookingId` and `userId`, or `blockId`), with a unique index on `turfId` + `date` + `hour`. A
  Booking or Block and its Slots are saved in one transaction, so a taken hour makes the whole of
  it fail.
- `users`: `uid`, `email`, `name`, `role` (`player`, or `admin` set by `npm run make-admin`).

## Requirements and where they are met

| Requirement | Files / components |
| --- | --- |
| **Week 13:** React project with Vite (JavaScript) | `client/vite.config.js`, `client/index.html`, `main.jsx`, all `.jsx` files |
| Forms with controlled inputs | `pages/Login.jsx`, `pages/SignUp.jsx`, `components/BookingForm.jsx` (state in `pages/BookTurf.jsx`) |
| Form validation (hand-written) | `lib/validation.js`; `validateBookingDetails` and `getRangeProblem` in `shared/src/`, used by both the form and the server; errors shown by `components/FormField.jsx` and `components/ErrorMessage.jsx` |
| Reusable components with props | `components/SlotButton.jsx`, `TurfCard.jsx`, `BookingCard.jsx`, `PriceSummary.jsx`, `BookingForm.jsx`, `ConfirmationDialog.jsx` |
| Reusable components with children | `components/PageWrapper.jsx`, `FormField.jsx`, `ProtectedRoute.jsx`, `PublicOnlyRoute.jsx`, `ErrorMessage.jsx`, `AuthCard.jsx` |
| `useState` | `pages/BookTurf.jsx`, `pages/MyBookings.jsx`, `pages/Login.jsx`, `pages/Turfs.jsx`, `components/TurfImage.jsx`, `App.jsx` |
| `useEffect` | `context/AuthContext.jsx` (auth listener), `lib/useAvailability.js` (live slot grid), `lib/useApi.js` (`useApi`, and `useAuthedApi` for signed-in loading and refreshing on focus, used by `pages/MyBookings.jsx` and the Admin dashboard sections), `App.jsx` (theme), `lib/useNow.js` (timer), `lib/useDocumentTitle.js`, `components/Layout.jsx` |
| Routing and navigation | `App.jsx` (routes), `components/Layout.jsx` (`Outlet`), `components/Navbar.jsx` (`NavLink`, `useNavigate`), `pages/BookTurf.jsx` (`useParams`), `components/ProtectedRoute.jsx`, `lib/useSignInAgain.js` |
| Debugging state, props, components | React DevTools and the browser console; `console.error` in `pages/BookTurf.jsx` and `pages/MyBookings.jsx`; `components/ErrorMessage.jsx` |
| Tailwind CSS | `index.css`, class names in every component |
| shadcn/ui | `components.json`, `components/ui/`; used in `Navbar.jsx` (dropdown, avatar, button), `BookTurf.jsx` (select, skeleton, alert, badge), `ConfirmationDialog.jsx` (dialog, alert) and `MyBookings.jsx` (dialog, tabs), `AuthCard.jsx` and `BookingCard.jsx` (card), `FormField.jsx` (label), `Rules.jsx` (accordion) |
| **Week 14:** Firebase email/password authentication | `firebase/config.js`, `context/AuthContext.jsx`, `pages/SignUp.jsx`, `pages/Login.jsx`, `lib/authErrors.js`; checked on the server in `server/src/auth.js` |
| **Week 14:** Google sign-in | `firebase/config.js` (`googleProvider`), `loginWithGoogle` in `context/AuthContext.jsx`, `components/GoogleButton.jsx` |

Paths without a folder prefix are inside `client/src/`.

## Known limits

- There is no online payment: Players pay at the Turf.
- The live slot grid uses an in-process event emitter, which works because the API runs as a
  single instance. Running several instances would need a shared channel between them.
- Render's free tier sleeps when idle, so the first request after a quiet spell is slow (see
  [Cold starts](#the-settings-for-reference)).
- Firebase is kept on `12.15` (`~` in `client/package.json`) because some newer packages ask for
  Node 24.
