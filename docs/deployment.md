# Deployment

Run commands from the `kiit-campus-companion` project root using Node.js 24 LTS and npm. The project includes Firebase Hosting and Vercel configuration for the same static web build, and EAS profiles for an installable Android APK and an optional iOS TestFlight build.

## 1. Prepare Firebase

1. Create a Firebase project and register its Web app. Enable Google sign-in in Authentication and create a Firestore database. Follow [Google sign-in setup](firebase-auth.md).
2. Copy the environment template and fill it with the configuration from your own project.

   ```sh
   npm ci
   cp .env.example .env
   ```

   The Firebase API key, auth domain, project ID and app ID are required for all platforms. Storage bucket and messaging sender ID are optional. The Google Web OAuth client ID is required for Android and iOS; the iOS OAuth client ID is also required for iOS. The Cloudinary variables are optional for direct file uploads. Hosted HTTPS links work with the free setup. Keep service-account and signing credentials outside the client environment. The `EXPO_PUBLIC_*` values become part of the compiled application.

3. Log in to the Firebase CLI and deploy the project's Firestore rules and indexes to the correct project. Replace `YOUR_FIREBASE_PROJECT_ID` with your actual project ID.

   ```sh
   npx firebase-tools@latest login
   npx firebase-tools@latest deploy --only firestore:rules,firestore:indexes --project YOUR_FIREBASE_PROJECT_ID
   ```

   Wait until the composite indexes are ready. See [Firestore schema and security](firestore-sync.md).

4. Sign in with your verified KIIT Google account, complete onboarding, and grant the intended administrator the Firebase custom claim described in [Admin panel setup](admin-panel.md). Use the admin panel to import authorized student directory records, the subject catalog and timetable, publish event editions and PYQs. Shared data appears as students' caches refresh.

## 2. Build and test the web application

```sh
npx tsc --noEmit
npm run lint
npm test
npm run build:web
```

The final command runs the static Expo Router export and creates the service worker in `dist/`. The real Firebase configuration is embedded at build time. Rebuild after changing environment values.

To preview the Hosting configuration locally without publishing:

```sh
npx firebase-tools@latest emulators:start --only hosting --project demo-kiit-campus-companion
```

Open the printed localhost URL. The Hosting emulator only serves the site. The application still contacts the Firebase project configured in `.env`. The first visit and first sign-in require a connection.

Static routes use extensionless URLs such as `/admin`, `/cgpa`, and `/pyqs`. For events added after deployment, the app links to the static detail route `/events/view?id=EVENT_ID`; the ID is read from Firestore while the app runs.

The service worker caches static files after the first online visit. Private records remain in their account-scoped local storage and are refreshed from Firestore. A new deployment installs a new cache version. Close all tabs of the previous version and reopen the site if a worker is waiting to activate.

[Expo static export](https://docs.expo.dev/router/web/static-rendering/) · [Firebase Hosting configuration](https://firebase.google.com/docs/hosting/full-config)

## 3. Publish the web application

Choose one of the following hosts.

### Firebase Hosting

The existing `firebase.json` serves `dist/`, supports extensionless routes and sets the service worker to revalidate. Use the Firebase project you prepared above.

```sh
npm run build:web
npx firebase-tools@latest deploy --only hosting --project YOUR_FIREBASE_PROJECT_ID
```

Open the Hosting URL printed by the CLI. In Firebase Authentication settings, add your deployed hostname to **Authorized domains** if necessary. Use the exact hostname, without its protocol or path.

For future releases, rebuild and run the Hosting deploy command again. Deploy updated Firestore rules or indexes separately when those change.

[Firebase Hosting quickstart](https://firebase.google.com/docs/hosting/quickstart)

### Vercel

The supplied `vercel.json` selects the Other framework preset, runs `npm ci` and `npm run build:web`, publishes `dist/` with clean URLs, and revalidates the service worker.

1. Import the Git repository into your Vercel account. If the app is inside a larger repository, set the project Root Directory to the app folder.
2. In Project Settings, select Node.js 24.x. Add the Firebase and optional Cloudinary environment variables from `.env.example` to the relevant Production and Preview environments. The values must come from your own Firebase and Cloudinary projects.
3. Deploy. Open the resulting site and add its stable hostname to Firebase Authentication → Settings → Authorized domains. Repeat for any preview hostname where Google sign-in is needed.

Vercel serves the web app. The Firebase CLI commands in section 1 still publish the database rules and indexes. Changing Vercel build-time environment variables requires a new deployment.

[Vercel project configuration](https://vercel.com/docs/project-configuration/vercel-json)

## 4. Build an Android APK with EAS

The `preview` profile in `eas.json` creates a signed installable APK using EAS's preview environment.

1. Choose the Android package and iOS bundle identifier in `app.json` before creating native OAuth clients. The defaults are `com.kiitcampuscompanion.unofficial`. Keep the same IDs for subsequent builds.
2. Make sure the project is in a Git checkout and that the environment and signing credentials are excluded. Sign in to Expo and link your EAS project.

   ```sh
   npx eas-cli@latest login
   npx eas-cli@latest init
   ```

   If EAS asks you to update dynamic app configuration, put the actual linked project's UUID in `expo.extra.eas.projectId` in `app.json`, keeping all other fields. `app.config.ts` preserves this value. Find the UUID on the Expo project settings page.

3. Upload the client environment to the preview environment, configure Android signing, then start the build.

   ```sh
   npx eas-cli@latest env:push preview --path .env
   npx eas-cli@latest credentials --platform android
   npx eas-cli@latest build --platform android --profile preview
   ```

   Use a signing keystore you control or let EAS generate and manage one. For Google sign-in, register the SHA-1 fingerprint of that signing certificate and the selected Android package as an Android OAuth client in the same Firebase/Google Cloud project. EAS Credentials or the Expo project credentials page shows the keystore fingerprint. If the first build creates the keystore, add its fingerprint before testing sign-in. See [native OAuth setup](firebase-auth.md).

4. Download the APK from your EAS build page when the job succeeds. Install it on your phone or an emulator with Google Play Services. With Android platform tools and a connected device, use:

   ```sh
   adb install -r path/to/kiit-campus-companion.apk
   ```

   Sign in, load the timetable, grant notification permission and confirm local class/event delivery. An EAS `production` Android build uses the store distribution profile for later Play Store distribution.

[Android APK builds](https://docs.expo.dev/build-reference/apk/) · [EAS environments](https://docs.expo.dev/eas/environment-variables/) · [Google authentication on Android](https://docs.expo.dev/guides/google-authentication/)

## 5. Optional iOS TestFlight

TestFlight requires an Apple Developer Program membership and App Store Connect access.

1. Register the selected `ios.bundleIdentifier` in your Apple account and create an App Store Connect app record for it. Register the corresponding iOS OAuth client in the same Google Cloud/Firebase project and set `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` in `.env`. The native Google config uses this value to set its callback URL scheme.
2. Upload the production client environment, build the store-signed IPA, then submit the chosen build using the existing `production` profile.

   ```sh
   npx eas-cli@latest env:push production --path .env
   npx eas-cli@latest build --platform ios --profile production
   npx eas-cli@latest submit --platform ios --profile production
   ```

   Set up Apple signing and submission credentials when EAS prompts, and select the correct App Store Connect app and build. Supply the app icon and required App Store metadata for distribution.

3. After Apple processes the build, open the app's TestFlight tab in App Store Connect, create an internal test group and add authorized testers. For external testers, supply beta metadata and submit the build for beta review. Test Google sign-in, profile restoration, PDF opening and local reminders on an actual iPhone.

[Expo TestFlight distribution](https://docs.expo.dev/submit/testflight/) · [Apple TestFlight overview](https://developer.apple.com/testflight/)

## 6. Release checks

- Verify eligible KIIT Google sign-in and rejection of other domains; complete onboarding and reopen the profile.
- Test the student and administrator views independently, including CSV preview, role-restricted writes and one pending PYQ approval.
- Import a timetable for the student's actual branch, semester and section. Check Home's current/next class and the Classes tab. Verify weighted SGPA/CGPA with two semesters.
- Publish an event with a supported media link and open its detail page directly and from Events. Verify that event history and the latest PYQ load.
- After the first online visit and sync, disable the network, reopen the app, edit a semester and restore connectivity. Confirm the queued change syncs.
- On iOS and Android, test scheduled notifications with permission granted and denied and after changing an event date. Web displays the mobile-only availability notice.
- On deployed web, refresh a direct route such as `/cgpa` or `/admin` and confirm proper access control. Check light and dark mode, mobile and desktop layout, and service worker offline reload.

Keep the Firebase project ID, EAS project ID and native signing identity stable for releases. The application is an unofficial student project. Firebase Auth, Firestore and hosted uploads must be configured in the accounts you control before the production deployment can operate with real data.

For optional background push announcements on native devices, see [Event announcements](event-announcements.md). The default setup uses in-app announcements and local alerts when data refreshes.
