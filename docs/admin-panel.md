# Web administration

Sign in with a verified KIIT Google account that has the Firebase Auth custom claim `role: "admin"`. Open **Profile → Open admin panel** or visit `/admin` directly. The route checks a refreshed ID token. Firestore rules enforce the same claim for shared writes and keep private student data accessible only to its owner. Role assignment requires a trusted Admin SDK environment, as described in [Firestore setup](firestore-sync.md).

### Granting administrator access

First sign in once with the intended KIIT account, then look up its UID in Firebase Authentication. A project administrator can set the claim in a separate trusted Node environment using the Firebase Admin SDK and Application Default Credentials for the correct project. For example, after setting the real project ID and user UID as environment variables on that trusted machine:

```js
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

initializeApp({ credential: applicationDefault(), projectId: process.env.FIREBASE_PROJECT_ID });
const auth = getAuth();
const uid = process.env.ADMIN_UID;
if (!uid) throw new Error('ADMIN_UID is required');
const user = await auth.getUser(uid);
if (!user.emailVerified || !/^[^@\s]+@kiit\.ac\.in$/i.test(user.email ?? '') ||
    !user.providerData.some((provider) => provider.providerId === 'google.com')) {
  throw new Error('A verified KIIT Google account is required');
}
await auth.setCustomUserClaims(uid, { ...user.customClaims, role: 'admin' });
```

Sign out and sign in again to refresh the account role. Keep the privileged credentials in the trusted environment. [Firebase custom claims](https://firebase.google.com/docs/auth/admin/custom-claims)

## Events

Create a series once, then add its individual editions. The editor accepts dates in IST using `YYYY-MM-DD HH:mm`, stores UTC timestamps and derives the edition year from its campus start date. Use **Create next edition** to copy the latest edition's details and media with new dates. Edit the resulting edition as needed.

Paste publicly accessible HTTPS media links for image, GIF, video and PDF assets. Direct image and MP4 links work inline. Google Drive shares may open in the browser. Optional file uploads use Cloudinary through the existing media interface.

To enable direct uploads, set `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME` and `EXPO_PUBLIC_CLOUDINARY_EVENT_UPLOAD_PRESET` to your Cloudinary environment's cloud name and unsigned event-media preset. Configure allowed formats and upload limits in that preset. Unsigned browser-upload presets are visible to clients, so restrict their capabilities and use hosted links if you do not want to expose a preset. Firebase Storage is unnecessary. [Cloudinary upload presets](https://cloudinary.com/documentation/upload_presets)

## CSV imports

Each import includes a downloadable example, a paste or file input, a row-level preview, and validation before any writes. Imports allow up to 500 rows in one atomic batch. Split larger files into smaller batches. An existing record with the same key is updated; imports preserve other records.

| Import | Columns | Notes |
| --- | --- | --- |
| Timetable | branch, semester, section, id, day, startTime, endTime, subjectCode, subjectName, faculty, room, type | day accepts 0–6 (Sunday first) or a day name. Use 24-hour HH:mm and theory/lab. Use the assigned section code (e.g. 12) as entered in Profile. Keep slot IDs stable within each group. |
| Subjects | subjectCode, name, credits, semester, branches | Use a pipe-separated list such as `CSE\|IT`. Names must match the branch values in student profiles. |
| PYQs | subjectCode, examType, year, fileUrl, term, setNumber | Use mid/end and a public HTTPS PDF/Drive link. Optional term (spring/autumn) and setNumber distinguish same-year papers. Import the subject first. |

Bulk papers use subject catalog metadata, are published as approved, and use a stable ID derived from the subject, exam, year and URL so that retrying the same import does not create duplicate bulk records.

## PYQ approval

Open the PDF of an earlier pending submission, review its metadata, and press **Approve**. The approval transaction uses the current subject catalog to populate the paper's subject name, semester and branches. The existing student uploader identity is retained.

Admin writes require an online, verified session. Student screens refresh their account-scoped caches on foregrounding and periodically while active.

## Roll number corrections

Use the Roll numbers section with a student’s UID from Firebase Authentication and the corrected roll number. The operation updates only that field and requires an admin claim. The panel never loads the student’s personal profile or contact details.

## Student directory and event announcements

The Students section provides CSV import, verification and correction review. See [Student verification](student-verification.md). Publishing an active new event creates an announcement automatically. See [Event announcements](event-announcements.md) for native alert setup.
