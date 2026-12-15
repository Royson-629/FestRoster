# FestRoster REST API Contract (Spring Boot Backend)

This document defines the HTTP+JSON contract expected by the FestRoster React frontend when `VITE_USE_MOCKS=false` and `VITE_API_BASE_URL` points to the Spring Boot server.

## Conventions

- **Naming**: `camelCase` JSON fields everywhere.
- **IDs**: Stable string IDs (e.g., UUIDs or prefixed opaque IDs like `fest-techspark-2026`, `evt-coding-sprint`).
- **Timestamps & Dates**:
  - Calendar dates: ISO 8601 date (`YYYY-MM-DD`, e.g., `2026-12-22`).
  - Date-times: ISO 8601 with explicit timezone offset (e.g., `2026-12-22T09:30:00+05:30` or `Z`).
- **DTO Separation**: Public endpoints (`/api/public/**`) MUST return only public-safe DTOs (`PublicFestDetail`, `PublicFestEvent`, `PublicApplicationReceipt`). Never expose other students' applications, contact details, teacher notes, or the private WhatsApp group invite link on public endpoints.
- **Authentication**: Cookie/session or bearer auth verified by Spring Security. The frontend sends `credentials: 'include'`.

---

## Consistent Error Shape

All `4xx` and `5xx` JSON responses should return this shape:

```json
{
  "status": 409,
  "code": "DUPLICATE_APPLICATION",
  "message": "An application with this register number or email has already been submitted for this fest.",
  "fieldErrors": {
    "registerNumber": "Already registered for this fest."
  },
  "timestamp": "2026-12-15T14:30:00+05:30",
  "path": "/api/public/fests/TECHSPARK26/applications"
}
```

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `status` | `number` | Yes | HTTP status code (`400`, `401`, `403`, `404`, `409`, `422`, `500`) |
| `code` | `string` | Yes | Stable machine-readable error code |
| `message` | `string` | Yes | Human-readable summary safe to display in UI |
| `fieldErrors` | `Record<string, string>` | No | Optional field-level validation messages |
| `timestamp` | `string` | Yes | ISO 8601 datetime with timezone offset |
| `path` | `string` | No | Request URI |

---

## Endpoints

### 1. `GET /api/auth/me`

Returns the authenticated teacher session.

- **Status Codes**: `200 OK`, `401 Unauthorized`
- **Response (`TeacherSession`)**:
```json
{
  "teacherId": "teacher-101",
  "name": "Prof. Meera Nair",
  "email": "meera.nair@college.edu",
  "department": "Department of Computer Applications",
  "institution": "St. Xavier Autonomous College",
  "role": "TEACHER",
  "isMockSession": false
}
```

---

### 2. `GET /api/fests` & `POST /api/fests`

Lists fests owned by the current teacher (`GET`) or creates a new draft fest (`POST`).

- **`GET /api/fests` Response (`FestSummary[]`, `200 OK`)**:
```json
[
  {
    "id": "fest-techspark-2026",
    "name": "TechSpark 2026 Inter-Collegiate Fest",
    "hostCollege": "Crescent Institute of Technology",
    "venue": "Crescent Main Campus, Bengaluru",
    "startDate": "2026-12-22",
    "endDate": "2026-12-23",
    "status": "PUBLISHED",
    "rosterStatus": "DRAFT",
    "publicCode": "TECHSPARK26",
    "applicationDeadline": "2026-12-20T18:00:00+05:30",
    "eventCount": 4,
    "applicationCount": 5
  }
]
```

- **`POST /api/fests` Request (`CreateFestRequest`)**:
```json
{
  "name": "Zenith IT Fest 2026",
  "hostCollege": "National Institute of Science",
  "venue": "Main Campus, Kochi",
  "startDate": "2026-12-28",
  "endDate": "2026-12-29"
}
```
- **Status Codes**: `201 Created` (returns `FestDetail`), `400 Bad Request`, `401 Unauthorized`

---

### 3. `GET /api/fests/{festId}`

Returns full teacher-owned fest details, events, deadline, status, and communications settings.

- **Status Codes**: `200 OK`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`
- **Response (`FestDetail`)**:
```json
{
  "id": "fest-techspark-2026",
  "name": "TechSpark 2026 Inter-Collegiate Fest",
  "hostCollege": "Crescent Institute of Technology",
  "venue": "Crescent Main Campus, Bengaluru",
  "startDate": "2026-12-22",
  "endDate": "2026-12-23",
  "status": "PUBLISHED",
  "rosterStatus": "DRAFT",
  "publicCode": "TECHSPARK26",
  "applicationDeadline": "2026-12-20T18:00:00+05:30",
  "eventCount": 4,
  "applicationCount": 5,
  "latestExtractionJobId": "job-101",
  "events": [
    {
      "id": "evt-coding-sprint",
      "name": "CodeSprint Debugging",
      "startTime": "2026-12-22T09:30:00+05:30",
      "endTime": "2026-12-22T11:30:00+05:30",
      "venue": "Main Auditorium Lab 2",
      "format": "TEAM",
      "participantLimit": 2,
      "teamSizeMin": 2,
      "teamSizeMax": 2,
      "eligibility": "UG Computer Science / BCA / IT students",
      "rules": "2 members per team; maximum 1 team per visiting college.",
      "sourcePage": 2,
      "sourceExcerpt": "CodeSprint Debugging (Team of 2) — 22 Dec, 9:30 AM to 11:30 AM",
      "unclearFields": [],
      "reviewNote": null,
      "confirmed": true
    }
  ],
  "communications": {
    "whatsappGroupInviteLink": "",
    "letterSettings": {
      "institutionName": "St. Xavier Autonomous College",
      "recipientBlock": "The Principal,\nSt. Xavier Autonomous College",
      "festName": "TechSpark 2026 Inter-Collegiate Fest",
      "hostVenue": "Crescent Institute of Technology, Bengaluru",
      "festDatesText": "22 Dec 2026 – 23 Dec 2026",
      "signatureBlock": "Prof. Meera Nair\nFaculty Coordinator"
    }
  }
}
```

---

### 4. `POST /api/fests/{festId}/brochure`

Uploads a PDF, JPG, or PNG brochure (`multipart/form-data`, field name `file`) and returns an extraction job ID.

- **Request**: `multipart/form-data` with field `file` (`application/pdf`, `image/jpeg`, `image/png`)
- **Status Codes**: `202 Accepted` or `201 Created`, `400 Bad Request`, `415 Unsupported Media Type`
- **Response (`BrochureUploadResponse`)**:
```json
{
  "jobId": "job-101",
  "festId": "fest-techspark-2026",
  "status": "PROCESSING",
  "brochure": {
    "fileName": "TechSpark_Brochure.pdf",
    "contentType": "application/pdf",
    "fileSizeBytes": 412800,
    "uploadedAt": "2026-12-15T10:00:00+05:30"
  }
}
```

---

### 5. `GET /api/fests/{festId}/extraction/{jobId}`

Returns extraction job status (`UPLOADED | PROCESSING | NEEDS_REVIEW | CONFIRMED | FAILED`) and draft events with `sourcePage`, `sourceExcerpt`, and `unclearFields`.

- **Status Codes**: `200 OK`, `404 Not Found`
- **Response (`ExtractionJob`)**:
```json
{
  "jobId": "job-101",
  "festId": "fest-techspark-2026",
  "status": "NEEDS_REVIEW",
  "brochure": {
    "fileName": "TechSpark_Brochure.pdf",
    "contentType": "application/pdf",
    "fileSizeBytes": 412800,
    "uploadedAt": "2026-12-15T10:00:00+05:30"
  },
  "draftEvents": [
    {
      "id": "evt-data-jam",
      "name": "DataPulse Analytics Jam",
      "startTime": null,
      "endTime": null,
      "venue": "TBA (Block C)",
      "format": "INDIVIDUAL",
      "participantLimit": null,
      "teamSizeMin": null,
      "teamSizeMax": null,
      "eligibility": "Final year UG / PG preferred",
      "rules": "CSV dataset challenge; exact slot smudged on poster.",
      "sourcePage": 5,
      "sourceExcerpt": "DataPulse Analytics Jam — Afternoon slot ... max entries: [illegible]",
      "unclearFields": ["startTime", "endTime", "participantLimit", "venue"],
      "reviewNote": "Timing and participant limit were illegible on page 5.",
      "confirmed": false
    }
  ],
  "errorMessage": null
}
```

---

### 6. `PUT /api/fests/{festId}/events`

Saves teacher-reviewed events, rules, timings, and confirmation status.

- **Request (`SaveEventsRequest`)**:
```json
{
  "events": [ /* FestEvent[] */ ],
  "markExtractionConfirmed": true
}
```
- **Status Codes**: `200 OK` (returns updated `FestDetail`), `400 Bad Request`, `403 Forbidden`, `404 Not Found`

---

### 7. `POST /api/fests/{festId}/publish`

Sets the application deadline and publishes/updates the shareable `publicCode`.

- **Request (`PublishFestRequest`)**:
```json
{
  "applicationDeadline": "2026-12-20T18:00:00+05:30"
}
```
- **Response (`PublishFestResponse`, `200 OK`)**:
```json
{
  "festId": "fest-techspark-2026",
  "publicCode": "TECHSPARK26",
  "applicationDeadline": "2026-12-20T18:00:00+05:30",
  "status": "PUBLISHED"
}
```
- **Status Codes**: `200 OK`, `400 Bad Request` (e.g., `NO_CONFIRMED_EVENTS`, invalid deadline)

---

### 8. `POST /api/fests/{festId}/close`

Immediately stops accepting public student applications for the fest.

- **Status Codes**: `200 OK` (returns updated `FestDetail`), `403 Forbidden`, `404 Not Found`

---

### 9. `GET /api/public/fests/{publicCode}` (Public, Unauthenticated)

Returns public-safe event details and submission status (`OPEN | CLOSED | DEADLINE_PASSED | NOT_PUBLISHED`). Contains **zero** student responses and **zero** private invite links.

- **Response (`PublicFestDetail`, `200 OK`)**:
```json
{
  "publicCode": "TECHSPARK26",
  "festName": "TechSpark 2026 Inter-Collegiate Fest",
  "hostCollege": "Crescent Institute of Technology",
  "venue": "Crescent Main Campus, Bengaluru",
  "startDate": "2026-12-22",
  "endDate": "2026-12-23",
  "applicationDeadline": "2026-12-20T18:00:00+05:30",
  "applicationStatus": "OPEN",
  "events": [
    {
      "id": "evt-coding-sprint",
      "name": "CodeSprint Debugging",
      "startTime": "2026-12-22T09:30:00+05:30",
      "endTime": "2026-12-22T11:30:00+05:30",
      "venue": "Main Auditorium Lab 2",
      "format": "TEAM",
      "participantLimit": 2,
      "teamSizeMin": 2,
      "teamSizeMax": 2,
      "eligibility": "UG Computer Science / BCA / IT students",
      "rules": "2 members per team; maximum 1 team per visiting college.",
      "timingUnclear": false
    }
  ]
}
```
- **Status Codes**: `200 OK`, `404 Not Found`

---

### 10. `POST /api/public/fests/{publicCode}/applications` (Public, Unauthenticated)

Submits a student's contact details, optional WhatsApp opt-in, and per-event self-reported experience/motivation.

- **Request (`SubmitPublicApplicationRequest`)**:
```json
{
  "fullName": "Neha Sharma",
  "classAndSection": "III BCA A",
  "registerNumber": "0024BCA099",
  "phoneCountryCode": "+91",
  "phoneNumber": "9876543210",
  "email": "neha.sharma@college.edu",
  "whatsappOptIn": true,
  "eventInterests": [
    {
      "eventId": "evt-coding-sprint",
      "experienceLevel": "EXPERIENCED",
      "pastCompetitionsAndOutcomes": "2nd place in College Coding Relay 2025",
      "motivation": ""
    },
    {
      "eventId": "evt-it-quiz",
      "experienceLevel": "NEW",
      "pastCompetitionsAndOutcomes": "",
      "motivation": "Follow tech news daily and want inter-college quiz experience."
    }
  ]
}
```
- **Response (`PublicApplicationReceipt`, `201 Created`)**:
```json
{
  "applicationId": "app-7821",
  "submittedAt": "2026-12-15T14:35:00+05:30",
  "festName": "TechSpark 2026 Inter-Collegiate Fest",
  "applicantName": "Neha Sharma",
  "selectedEventNames": ["CodeSprint Debugging", "ByteBrain IT Quiz"],
  "notice": "Your interest has been recorded. Submitting interest is not a final selection."
}
```
- **Status Codes**: `201 Created`, `400 Bad Request`, `404 Not Found`, `409 Conflict` (`DUPLICATE_APPLICATION` or `SUBMISSIONS_CLOSED`)

---

### 11. `GET /api/fests/{festId}/applications`

Private teacher view of all student applications for a fest.

- **Status Codes**: `200 OK` (returns `TeacherApplication[]`), `401 Unauthorized`, `403 Forbidden`

---

### 12. `GET /api/fests/{festId}/roster` & `PUT /api/fests/{festId}/roster`

Reads (`GET`) or saves draft assignments (`PUT`) for the teacher's roster.

- **`PUT /api/fests/{festId}/roster` Request (`SaveRosterRequest`)**:
```json
{
  "assignments": [
    {
      "eventId": "evt-coding-sprint",
      "applicationId": "app-7821",
      "assignedAt": "2026-12-15T15:00:00+05:30"
    }
  ]
}
```
- **Response (`RosterState`, `200 OK`)**:
```json
{
  "festId": "fest-techspark-2026",
  "status": "DRAFT",
  "finalizedAt": null,
  "assignments": [
    {
      "eventId": "evt-coding-sprint",
      "applicationId": "app-7821",
      "assignedAt": "2026-12-15T15:00:00+05:30"
    }
  ],
  "clashWarnings": []
}
```
- **Status Codes**: `200 OK`, `400 Bad Request`, `409 Conflict` (`DUPLICATE_ROSTER_ASSIGNMENT`, `EVENT_LIMIT_EXCEEDED`)

---

### 13. `POST /api/fests/{festId}/roster/finalize`

Validates the roster against confirmed limits, event membership, and non-empty selection, then locks `status = "FINALIZED"`.

- **Status Codes**: `200 OK` (returns `RosterState`), `400 Bad Request`, `409 Conflict`

---

### 14. `PUT /api/fests/{festId}/communications`

Saves private WhatsApp group invite link and editable permission letter settings.

- **Request (`UpdateCommunicationsRequest`)**:
```json
{
  "whatsappGroupInviteLink": "https://chat.whatsapp.com/AbCdEf12345",
  "letterSettings": {
    "institutionName": "St. Xavier Autonomous College",
    "recipientBlock": "The Principal,\nSt. Xavier Autonomous College",
    "festName": "TechSpark 2026 Inter-Collegiate Fest",
    "hostVenue": "Crescent Institute of Technology, Bengaluru",
    "festDatesText": "22 Dec 2026 – 23 Dec 2026",
    "signatureBlock": "Prof. Meera Nair\nFaculty Coordinator"
  }
}
```
- **Status Codes**: `200 OK` (returns `FestCommunications`), `400 Bad Request`, `403 Forbidden`

---

### 15. `GET /api/fests/{festId}/permission-letter`

Generates and returns the official permission letter PDF (`Content-Type: application/pdf`). Must include selected students grouped by event with class & register number, and omit phone numbers and emails.

- **Status Codes**: `200 OK` (`application/pdf`), `400 Bad Request` / `409 Conflict` (if roster not finalized), `403 Forbidden`

---

## What Spring Boot Must Enforce Server-Side

Even though the React frontend performs pre-checks for immediate UX feedback, **Spring Boot must enforce every rule authoritatively**:

1. **Teacher Access & Ownership**: Require authenticated `TEACHER` role on `/api/auth/me` and every `/api/fests/{festId}/**` endpoint, and verify `fest.ownerTeacherId == currentTeacher.id`.
2. **Deadlines & Publication State**: On `POST /api/public/fests/{publicCode}/applications`, reject if `fest.status != PUBLISHED` or `Instant.now().isAfter(fest.applicationDeadline)`.
3. **Duplicate Applications**: Enforce uniqueness per fest (e.g., unique constraint on `(fest_id, lower(register_number))` and `(fest_id, lower(email))`) and return `409 Conflict` (`DUPLICATE_APPLICATION`).
4. **Event Membership**: Public submissions may only reference `confirmed = true` events belonging to that fest. Teacher roster assignments may only assign a student to an event they actually applied for.
5. **Participant Limits**: Enforce `count(assignments for event) <= event.participantLimit` inside a transaction (`409 Conflict` / `EVENT_LIMIT_EXCEEDED`).
6. **Schedule Clashes**: Recompute overlapping confirmed time windows for any student assigned to multiple events and return `clashWarnings` (never guessing when `startTime` or `endTime` is `null`).
7. **Roster Status**: Require a non-empty valid roster to transition `DRAFT -> FINALIZED`, and block `GET /api/fests/{festId}/permission-letter` unless `rosterStatus == FINALIZED`.
8. **Zero Sensitive Client Storage**: Never rely on `localStorage` for student data or credentials; use `HttpOnly` session cookies or short-lived server-validated tokens.
