# Student directory and profile verification

The application uses verified KIIT Google email for identity. The email's local part is the directory key. The student directory contains authorized academic data only.

## Administrator setup

Open the web admin panel's Students section. Download the directory CSV template and import records from an authorized student roster.

```csv
rollNo,name,program,branch,year,semester,section
1234567,Example Student,B.Tech,CSE,2,3,12
```

A directory entry is stored under `studentDirectory/{rollNo}`. Use the roll number as it appears in the college email. Existing entries are updated when you import the same roll number. The holder of the verified college email can fetch only their own record; administrators can maintain the roster. Phone and personal email remain under the student's private profile.

When an account signs in, the profile service looks up the student's directory record. If found, it automatically creates or refreshes the account's profile with the roster's name, program, branch, year, semester and section. It preserves the student's saved contact details, photo and theme. When no record is found, onboarding uses manually entered academic details.

## Verification and correction

Unverified students can edit their profile and submit a verification request. Verified students can edit personal details and submit an academic correction request. Directory-backed academic fields are locked by the Firestore rules and the profile editor. Requests are saved on the device and retried upon sync.

Administrators review the proposed fields against their authorized records in the Students section, and approve or decline. Approval updates the directory atomically with the request's status. The student's profile and dependent timetable/PYQs refresh on the next successful sync. A correction to the displayed roll number remains separate from the immutable email identity used for lookup.

The directory is an administrator-maintained student dataset. Load real academic records only from a source you are authorized to use.
