# Local reminders

On iOS and Android, Classes includes automatic weekly reminders for the timetable of your branch, semester and section. The default lead time is 10 minutes. Choose the lead time or turn class reminders off in the Classes tab. This preference is saved on the current device for the signed-in account. Weekly class reminders follow the device clock, matching the Classes screen.

The Events bell offers 1 day, 1 hour and 15 minutes before the edition's start time. The selected offset is stored in the account's Firestore event-reminder collection through a durable local queue. Choose **Cancel reminder** to remove it on the device and sync the removal.

Allow notification permission from Classes or when setting an event reminder. If permission is blocked, use **Open notification settings**. Android may deliver reminders approximately until exact alarm access is granted. **Enable exact timing** opens the relevant settings and refreshes the schedules. [Expo notification permissions](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/) · [Android exact alarms](https://developer.android.com/about/versions/14/changes/schedule-exact-alarms)

At startup, when returning to the foreground and while the app is active, campus data and reminder subscriptions refresh from Firestore. The device recalculates each event's notification time from the current edition start and the stored offset. It replaces changed schedules and cancels removed or completed events and obsolete class slots. A cached timetable and reminder subscriptions remain available offline. Pending cancellations are retained until synced. Sign-out clears the account's device alerts while preserving the cloud subscriptions for the next login. On iOS, up to 64 nearest outstanding requests are scheduled, with weekly classes using one recurring request per slot. Reopening the app refreshes the available slots.

Web shows a short mobile availability notice on Classes and Events and hides the native scheduling controls.

## Device checks

Use an iOS or Android development or standalone build on a phone to verify actual delivery. Grant notifications and confirm that the next class reminder uses the chosen lead time. Set an event bell reminder, move the event start in Firestore, reopen the app and confirm the new delivery time. Cancel another reminder and verify that it does not fire. Also test denied permissions, airplane mode and signing out. Native alerts can only be reconciled with Firestore changes after the app runs with a connection.
