# TurfTime

A football and cricket turf slot booking app for Chattogram, Bangladesh. Built as a university
class assignment with React and Firebase.

## Features

- Sign up and log in with email/password or Google
- Three turfs, with a filter by sport
- Booking for today and the following 6 days, in hourly slots from 6 AM to midnight
- Live slot grid: a slot turns red as soon as someone else books it
- 1 to 3 hour bookings with checks for booked hours, past hours and midnight
- Day and peak pricing with a live price breakdown
- Booking confirmation pop-up, and a re-check on the server before saving
- My Bookings: Upcoming, Past and Cancelled tabs, with cancelling
- Rules & FAQ page, 404 page, light and dark mode, toasts, mobile-friendly layout

## Tech stack

React 19 (JavaScript), Vite, Tailwind CSS 4, shadcn/ui, React Router, Firebase 12
(Authentication and Firestore), Sonner, Lucide icons.

You need **Node.js 22.12 or newer**.

## Firebase setup (do this once)

1. Go to <https://console.firebase.google.com> and sign in with a Google account.
2. Click **Create a project**, name it (for example `turftime`) and finish the steps.
   Google Analytics is not needed.
3. **Register a web app:** on the project page click the **Web** icon (`</>`), give it a nickname
   and click **Register app**. Firebase shows a `firebaseConfig` object.
4. **Copy the config into `.env`:** in the project folder run `cp .env.example .env`, then fill in:

   | `.env` name | `firebaseConfig` key |
   | --- | --- |
   | `VITE_FIREBASE_API_KEY` | `apiKey` |
   | `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
   | `VITE_FIREBASE_PROJECT_ID` | `projectId` |
   | `VITE_FIREBASE_STORAGE_BUCKET` | `storageBucket` |
   | `VITE_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
   | `VITE_FIREBASE_APP_ID` | `appId` |

   Write the values without quotes or commas.
5. **Turn on sign-in:** open **Authentication** → **Get started** → **Sign-in method**.
   Enable **Email/Password**. Then enable **Google**, choose a support email and save.
6. **Create the database:** open **Firestore Database** → **Create database**, pick a location near
   you (for example `asia-south1`) and start in **production mode**.
7. **Add the security rules:** open the **Rules** tab, replace everything with the contents of
   `firestore.rules`, and click **Publish**.

No indexes need to be created: all queries use only `==` filters.

## How to run

```bash
npm install
cp .env.example .env   # then fill in your Firebase values
npm run dev            # open the address it prints, usually http://localhost:5173
```

Without a filled-in `.env` the page stays blank and the console shows `auth/invalid-api-key`.

Other commands: `npm run lint`, `npm run build`, `npm run preview`.

**Trying it on a phone:** run `npm run dev -- --host` and open the "Network" address on a phone on
the same Wi-Fi. Email login works. For Google login, Firebase also requires the address to be listed
under Authentication → Settings → Authorized domains, and Google pop-ups generally need a properly
hosted HTTPS site.

## Folder structure

```
src/
  main.jsx            entry point (router + auth provider)
  App.jsx             routes and theme
  index.css           Tailwind, colours, dark mode
  components/         our reusable components
  components/ui/      shadcn/ui components
  pages/              one file per page
  context/            AuthContext.jsx
  firebase/           config.js
  data/               turfs.js
  lib/                booking helpers, validation, error messages, small hooks
firestore.rules       database security rules
.env.example          names of the required environment variables
```

## Data saved for each booking

Collection `bookings`: `turfId`, `turfName`, `sport`, `date` (`YYYY-MM-DD`), `startHour`, `hours`,
`totalPrice`, `name`, `phone`, `teamName`, `players`, `userId`, `userEmail`,
`status` (`confirmed` or `cancelled`), `createdAt`.

## Requirements and where they are met

| Requirement | Files / components |
| --- | --- |
| **Week 13:** React project with Vite (JavaScript) | `vite.config.js`, `index.html`, `src/main.jsx`, all `.jsx` files |
| Forms with controlled inputs | `pages/Login.jsx`, `pages/SignUp.jsx`, `components/BookingForm.jsx` (state in `pages/BookTurf.jsx`) |
| Form validation (hand-written) | `lib/validation.js`; `getRangeProblem` in `lib/bookingUtils.js`; errors shown by `components/FormField.jsx` and `components/ErrorMessage.jsx` |
| Reusable components with props | `components/SlotButton.jsx`, `TurfCard.jsx`, `BookingCard.jsx`, `PriceSummary.jsx`, `BookingForm.jsx`, `ConfirmationDialog.jsx` |
| Reusable components with children | `components/PageWrapper.jsx`, `FormField.jsx`, `ProtectedRoute.jsx`, `PublicOnlyRoute.jsx`, `ErrorMessage.jsx`, `AuthCard.jsx` |
| `useState` | `pages/BookTurf.jsx`, `pages/MyBookings.jsx`, `pages/Login.jsx`, `pages/Turfs.jsx`, `components/TurfImage.jsx`, `App.jsx` |
| `useEffect` | `context/AuthContext.jsx` (auth listener), `pages/BookTurf.jsx` and `pages/MyBookings.jsx` (live data), `App.jsx` (theme), `lib/useNow.js` (timer), `lib/useDocumentTitle.js`, `components/Layout.jsx` |
| Routing and navigation | `App.jsx` (routes), `components/Layout.jsx` (`Outlet`), `components/Navbar.jsx` (`NavLink`, `useNavigate`), `pages/BookTurf.jsx` (`useParams`), `components/ProtectedRoute.jsx` |
| Debugging state, props, components | React DevTools and the browser console; `console.error` in `pages/BookTurf.jsx` and `pages/MyBookings.jsx`; `components/ErrorMessage.jsx` |
| Tailwind CSS | `index.css`, class names in every component |
| shadcn/ui | `components.json`, `components/ui/`; used in `Navbar.jsx` (dropdown, avatar, button), `BookTurf.jsx` (select, skeleton, alert, badge), `ConfirmationDialog.jsx` and `MyBookings.jsx` (dialog, tabs), `AuthCard.jsx` and `BookingCard.jsx` (card), `FormField.jsx` (label), `Rules.jsx` (accordion) |
| **Week 14:** Firebase email/password authentication | `firebase/config.js`, `context/AuthContext.jsx`, `pages/SignUp.jsx`, `pages/Login.jsx`, `lib/authErrors.js` |
| **Week 14:** Google sign-in | `firebase/config.js` (`googleProvider`), `loginWithGoogle` in `context/AuthContext.jsx`, `components/GoogleButton.jsx` |

Paths without a folder prefix such as `src/` are inside `src/`.

## Known limits

- **Double booking:** the app re-checks the server just before saving, but two people clicking
  within the same fraction of a second could both succeed. Closing that gap needs a Firestore
  transaction or server code.
- **Privacy:** every signed-in user can read all booking documents, including names and phone
  numbers, because the app reads them to find taken slots. A real product would keep a separate
  collection with only the taken hours.
- **Trust:** the price and form checks run in the browser. The security rules check who is writing,
  not whether the price is correct.
- There is no online payment, and the turf list is a static file.
- `npm audit` reports issues in `@grpc/grpc-js`, which Firestore uses in Node.js, not in the browser
  app. Do not run `npm audit fix --force`: it downgrades Firebase to a very old version.
- Firebase is kept on `12.15` (`~` in `package.json`) because some newer packages ask for Node 24.
