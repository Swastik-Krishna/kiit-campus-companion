# Google sign-in setup

KIIT Companion signs in through Google. Eligible students must use a verified email address ending in `@kiit.ac.in`. Firestore also checks the verified domain and Google sign-in provider.

## Firebase and web

1. Open the [Firebase console](https://console.firebase.google.com/) and create or select your project. Register a Web app and copy its configuration.
2. In **Authentication → Sign-in method**, enable **Google**, choose the project support email, and save. Disable the old Email/Password provider if it is enabled.
3. In Authentication settings, check the authorized domains for your published site and your development URL (add `localhost` for local web testing if needed).
4. Copy `.env.example` to `.env` and fill in the Firebase Web app configuration. Set `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` to the Web OAuth client ID from the Google provider configuration. Client IDs are public identifiers. Keep service-account credentials and OAuth client secrets out of the app.
5. Run `npm ci`, then `npx expo start --web --clear`. Publish the [Firestore rules](firestore-sync.md) in the same Firebase project.

[Firebase Google authentication](https://firebase.google.com/docs/auth/web/google-signin)

## Native iOS and Android

1. In the same Google Cloud/Firebase project, register an Android OAuth client for the Android package in `app.json` and the SHA-1 signing certificate of the Android build you will install. Register fingerprints for the development and release signing certificates you use.
2. Register an iOS OAuth client for the iOS bundle identifier in `app.json`. Copy its client ID into `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`.
3. The native Google SDK receives the Web OAuth client ID and the configured iOS OAuth client ID. `app.config.ts` derives the iOS callback URL scheme from your iOS client ID. The Firebase JavaScript SDK then exchanges Google's ID token for the Firebase session.
4. Use a native development or standalone build, for example `npx expo run:android`, `npx expo run:ios`, or the [EAS build instructions](deployment.md). The native Google module requires a custom native build. Add the `EXPO_PUBLIC_*` values to the EAS environment before building remotely.

[Expo Google authentication](https://docs.expo.dev/guides/google-authentication/) · [Native Google SDK setup](https://react-native-google-signin.github.io/docs/setting-up/expo)

## Verify

- Sign in with a verified KIIT Google account and complete onboarding. The profile opens on subsequent sessions on the same device.
- Attempt to sign in with another Google domain and verify access is denied.
- Restart the app after signing in. A previously verified Google session and locally saved profile can be restored offline.
- Edit your profile and choose a photo from the device. Onboarding and contact details sync to the private Firestore profile when online. A resized photo selected from the device stays local until hosted photo uploads are available.
