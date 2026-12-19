# Firestore sync

## Set up the database

1. Complete [Firebase Auth setup](firebase-auth.md) and use the same Firebase project.
2. Create Firestore Database in Production mode. From the app directory, deploy its rules and indexes with `firebase deploy --only firestore:rules,firestore:indexes --project YOUR_PROJECT_ID`. Alternatively, publish `firestore.rules` in the console and create the composite indexes listed in `firestore.indexes.json`. Review existing rules before publishing if the project serves other apps.
3. Sign in with a verified KIIT Google account and finish onboarding. Verify that `users/{uid}` appears. Edit the profile, then sign into another device with the same account to check that the profile is restored.

## Collection fields

| Document path | Fields |
| --- | --- |
| `users/{uid}` | `name`, `rollNo`, `collegeEmail`, `personalEmail`, `phone`, `photoURL`, `program`, `branch`, `year`, `semester`, `section`, `themePref`, `role` |
| `timetables/{branch}_{semester}_{section}/slots/{id}` | `day` (0 Sunday through 6 Saturday), `startTime`, `endTime` (`HH:mm`), `subjectCode`, `subjectName`, `faculty`, `room`, `type` (`theory` or `lab`) |
| `subjects/{subjectCode}` | `name`, `credits`, `semester`, `branches` (array) |
| `eventSeries/{seriesId}` | `name`, `about`, `coverImage` |
| `events/{eventId}` | `seriesId`, `year`, `title`, `startAt`, `endAt`, `venue`, `description`, `media` (array of `{type, url, caption}`), `status`, `createdBy` |
| `pyqs/{id}` | `subjectCode`, `subjectName`, `semester`, `branches`, `examType`, `year`, `fileUrl`, `status`, `uploadedBy`, optional `term`, `setNumber` |
| `studentDirectory/{rollNo}` | `name`, `program`, `branch`, `year`, `semester`, `section` |
| `profileRequests/{uid}` | UID, roll number, verified college email, requested academic fields, reason, status, submission time |
| `eventAnnouncements/{eventId}` | `title`, `venue`, `publishedAt` |
| `users/{uid}/eventPushTokens/{deviceId}` | Token and update timestamp (private to account and trusted server) |
| `users/{uid}/semesters/{n}` | `courses` (array of `{name, credits, grade}`) |
| `users/{uid}/eventReminders/{eventId}` | `remindAt`, `offsetMinutes`, `notificationId` |
| `users/{uid}/recent/activity` | `items` (array of `{kind, id, title, viewedAt}`, newest first, maximum 20) |
| `requests/{id}` | `branch`, `semester`, `section`, `requestedBy`, `status`, `createdAt` |

Document identity comes from the document ID. The timetable group key normalizes branch and section to uppercase with hyphens for spaces and punctuation (for example `CSE_3_12`). Students enter their assigned section as a number or code in Profile. Saving academic details automatically loads the matching group. Match the section in the admin timetable CSV to that code. Match `branches[]` to the profile's branch value for subject lookup. Firestore event dates, reminder dates, recent view dates and request creation dates are timestamps. The service exposes ISO strings for dates in the application. File URLs use HTTPS.

The services in `src/services/CampusRecordsRepository.ts` and `src/services/FirestoreCampusRecords.ts` implement the new schema. Classes, Home and Events use the new repository. Event details display series information, previous years and media. Date-only legacy records remain visible as standalone all-day editions. PYQs use the branch and semester catalog, approved paper queries and a durable pending-submission queue. Legacy Notes routes preserve earlier account data. The semester calculator saves each student’s courses under `users/{uid}/semesters/{n}` and derives SGPA and overall CGPA from those course records.

## Access control

- Every allowed client operation requires a verified `@kiit.ac.in` Google session. The application never needs an ERP password.
- Users read their own profile and private subcollections. An administrator can correct a roll number with a field-only update, but cannot read another user's profile or modify their contacts. A student's initial roll number is derived from their college email.
- Administration requires the Firebase Auth custom claim `role: 'admin'` assigned by a trusted Admin SDK environment. The profile's role field mirrors the token; changing a Firestore document cannot grant privileges. After setting a claim, refresh the user's token or sign in again.
- Verified users may read shared timetable, subject, event series and event documents. Students browse approved papers. Earlier pending submission records and queued edits remain supported. Queries for approved papers include `status == 'approved'`, subject code and exam type. Personal submissions query `uploadedBy == uid`. [PYQ upload setup](pyq-uploads.md). Admins can approve papers and maintain shared records.

## Offline behavior

Profiles are stored locally per account and project. Step 2 profile records migrate on the first successful sync; subsequent profile edits are queued durably and retried on foregrounding and periodically while the app runs. Firestore profile edits preserve administrator changes to roll numbers. The selected device photo stays on that device until a hosted photo upload is available; existing HTTPS Google or hosted photo URLs sync. The last successful profile edit wins for editable fields across devices.

The existing notes outbox also remains locally available and syncs on reconnect. Classes and the Home summaries use account-scoped caches. The timetable cache includes branch, semester and section, including a confirmed empty result. Empty timetables allow students to queue a request locally; a stable request document ID prevents duplicate submissions on retry. Home refreshes records and device time while the app is active. Event series and editions are cached per account. Recent event views and native reminder changes queue locally for retry. A verified administrator can clone the latest edition with dates entered in IST; the original remains available in history. Media URLs should point to publicly accessible HTTPS files or a share link; direct playable MP4 links and public image/GIF URLs work inline, while provider viewer links and PDFs can open in a browser. Cached images and native video caching reduce repeated downloads; opening uncached remote files requires a connection. The semester calculator migrates the previous semester cache into its account-scoped offline queue. Adds, edits and removals update the dashboard locally and retry when connected. The last successful write to a given semester wins across devices. Older `users/{uid}/notes` and `users/{uid}/timetable` documents remain readable to their owners during migration.
