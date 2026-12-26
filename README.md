# KIIT Campus Companion

KIIT Companion is an unofficial student companion for iOS, Android and the web, built from one React Native/Expo codebase using Expo Router and strict TypeScript. It uses local account-scoped caches and queues with Firebase synchronization.

## Campus data API

All campus data services use the Node.js 24 JavaScript server in `server.mjs`.
The Expo client retains Firebase Google login. The server sends the caller's Firebase ID token to Firestore so existing security rules, indexes, stored data and event triggers still apply. No service account is needed.

Run `node --test server.test.mjs` and start the API in a separate terminal before starting Expo.

```sh
FIREBASE_PROJECT_ID=your-project-id WEB_ORIGIN=http://localhost:8081 node server.mjs
```

Set EXPO_PUBLIC_CAMPUS_API_URL in the Expo environment to http://127.0.0.1:4173 locally. Set WEB_ORIGIN to the exact Expo web origin. For phones use a reachable HTTPS server URL. HOST and PORT default to 127.0.0.1 and 4173. For hosting, configure HOST=0.0.0.0 behind HTTPS, enforce rate limits at the proxy and keep Authorization headers out of logs. Restart Expo after changing its environment. Use the same Firebase project on both sides.

Before release test login, profile reconciliation, a notes edit, offline retry, student access denial for admin imports and an admin batch against a staging project.

## Features

| Feature | What it does |
| --- | --- |
| Home | Live current/next class, today's schedule and upcoming events, recently viewed PYQ, current CGPA and latest SGPA. |
| Classes | Branch, semester and section timetable, day selector, current/next class, missing-timetable request. |
| Events | Today and upcoming editions, completed event history, media gallery, event announcements and native reminders. |
| PYQs | Subject and semester filtering, mid/end papers grouped by year with spring/autumn and numbered sets, PDF opening and search. Administrators publish papers. |
| SGPA & CGPA | Semester course lists, configurable KIIT grade points, credit-weighted per-semester and cumulative grades, local saves and Firestore sync. |
| Profile | Verified KIIT Google sign-in, automatic roster-based profiles or manual onboarding, verification requests, private contact fields, theme and photo selection. |
| Notifications | Weekly class alerts (default 10 minutes) and event alerts on iOS/Android, permission handling and automatic rescheduling. |
| Web administration | Admin-only event series and editions, media links/uploads, CSV timetable/subject/PYQ imports, paper approvals, student directory, verification and correction requests. |

Grade points are configured in [src/config/grades.ts](src/config/grades.ts) using the KIIT [examination regulations](https://coe.kiit.ac.in/examination-regulations). The CGPA is calculated across all saved courses using the sum of credit-points divided by the sum of credits.

## Getting started

Use Node.js 24 LTS and npm. Create a Firebase project, enable Google Authentication, create Firestore and publish the supplied rules and indexes. Follow [Firebase Auth setup](docs/firebase-auth.md) and [Firestore setup](docs/firestore-sync.md).

```sh
npm ci
cp .env.example .env
```

Fill `.env` with your Firebase Web app configuration and Google OAuth client IDs. The [environment template](.env.example) lists the supported variables. Keep the environment file untracked. Client variables prefixed with `EXPO_PUBLIC_` are included in app bundles.

```sh
npm run web
```

Open the localhost URL printed by Expo. For Android and iOS, configure native Google OAuth clients, then build a native development app with `npx expo run:android` or `npx expo run:ios` (on macOS with Xcode). The native Google module requires a custom native build.

Initial sign-in and setup require internet access and a verified `@kiit.ac.in` Google account. Onboarding saves academic details. Admins can populate the shared timetable, subjects and events from `/admin` after receiving the required custom claim.

## Offline and platform behavior

- Returning users can restore their eligible session and their saved profile and campus caches offline. Local semester edits, timetable requests, profile verification requests and event-reminder preferences retry synchronization.
- Cloud-hosted files must be available online on first use. Profile photo selection stays on the device; Google or other existing hosted profile photo URLs can sync.
- Local reminders run on iOS and Android. The Web app displays a short availability notice. Admin tools run on web.
- A production web export includes an offline service worker for static pages and assets. The first visit needs HTTPS or localhost and a connection to cache the files.
- Legacy notes remain available through the protected `/notes` route for students who saved them earlier.

## Architecture

```text
app/                 Expo Router screens and route guards
src/
  components/        Shared responsive UI, feature screens, providers, web admin
  models/            Strict domain types
  services/          Google/Firebase Auth, Firestore, AsyncStorage, sync, media, reminders
  utils/             Pure calculations, schedules, validation, CSV parsing, hooks
  config/            Firebase environment mapping, grade points, academic options
  theme/             Color, typography, spacing and appearance tokens
  data/              Legacy sample data
__tests__/           Jest tests
docs/                Firebase setup, uploads, reminders, admin and deployment
```

Screens delegate domain logic to services and utilities. Profile and academic data belong to the authenticated account. Firestore rules enforce the verified KIIT Google domain, ownership of private records and the administrator custom claim for shared writes. The admin panel uses those same rules for imports and approvals. Firebase Storage is optional because the media interface supports public Drive/Cloudinary URLs and configured Cloudinary uploads.

## Verify and build

```sh
npx tsc --noEmit
npm run lint
npm test
npm run build:web
```

Native JavaScript bundles can also be exported with `npx expo export --platform ios --platform android`. Installable native binaries are built through EAS.

## Deployment and setup guides

- [Deployment](docs/deployment.md) — Firebase Hosting or Vercel, EAS Android APK, optional iOS TestFlight and release checks
- [Firebase Auth](docs/firebase-auth.md) — Google-only authentication and native OAuth clients
- [Firestore](docs/firestore-sync.md) — data model, ownership and security rules
- [Admin panel](docs/admin-panel.md) — custom claims, event editing, CSV templates and approved PYQs
- [PYQ uploads](docs/pyq-uploads.md) — Drive links and optional Cloudinary file upload
- [Local reminders](docs/local-reminders.md) — permissions, scheduling and physical-device verification
- [Student directory](docs/student-verification.md) — roster import and academic verification
- [Event announcements](docs/event-announcements.md) — in-app alerts and optional remote push
