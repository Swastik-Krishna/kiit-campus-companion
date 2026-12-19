# New campus event alerts

Publishing a new upcoming or ongoing event from the admin panel also creates an event announcement in Firestore. The Home and Events screens show new announcements to eligible students. Completed events are available through History. Event bell reminders continue to work on native devices.

In the free setup, students can enable new-event alerts in the native Profile screen. The app checks new announcements when campus data refreshes and displays a local notification if notification permission is granted. Web users see the in-app announcement banner. A device that has never synced establishes its existing event list as a baseline.

## Optional remote notifications while the app is closed

The supplied Firebase Functions code sends new-event notifications through Expo Push Service to opted-in iOS and Android devices. A new announcement document triggers the function. Device tokens are saved in private account subcollections and are accessible to the trusted server, which deduplicates recipients and records delivery attempts. The push message contains only the event title, venue and ID.

Cloud Functions deployment requires Firebase's Blaze plan. Enable it only if you want remote push and accept the associated billing. [Firebase Functions pricing requirement](https://firebase.google.com/docs/functions/quotas)

1. Link the app to your EAS project and configure the Android FCM and iOS APNs push credentials in EAS. For Android, register the app package in Firebase and supply its downloaded google-services.json as the EAS file variable `GOOGLE_SERVICES_JSON` (or a local path in .env). The app config reads this variable. Upload the FCM service-account credential separately to EAS Credentials; keep it out of the app repository. [FCM setup](https://docs.expo.dev/push-notifications/fcm-credentials/). Follow the [Expo push notification setup](https://docs.expo.dev/push-notifications/push-notifications-setup/). Build a native app with the real Firebase and EAS project configuration.
2. Deploy the latest Firestore rules. Install the Firebase server dependencies from the project root and deploy the event notification function to your own Firebase project.

   ```sh
   npm ci --prefix functions
   npx firebase-tools@latest deploy --only firestore:rules --project YOUR_FIREBASE_PROJECT_ID
   npx firebase-tools@latest deploy --only functions:notifyNewEvent --project YOUR_FIREBASE_PROJECT_ID
   ```

3. Set `EXPO_PUBLIC_EVENT_PUSH_ENABLED=true` in the native build's EAS environment and rebuild it. This flag enables native token registration for users who opt in. Leave it false for the free local-alert setup.
4. Install the build on a physical device, sign in, enable new-event alerts in Profile and grant notification permission. Publish a future event from the admin panel, then check delivery with the app open and closed. Tapping an announcement opens the event details.

The Expo push request uses batches of at most 100 messages. Accepted tickets establish that Expo received the request; device delivery is subject to operating-system permissions and connectivity. A request with an uncertain network outcome is recorded for inspection rather than blindly sending another copy. [Expo push delivery](https://docs.expo.dev/push-notifications/sending-notifications/)

Web push remains outside the project scope.
