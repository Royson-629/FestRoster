# FestRoster Frontend- React

FestRoster helps a visiting college team turn an external fest brochure into a student interest form, a teacher-selected roster, a printable permission letter, and opted-in WhatsApp invite drafts.

## Tech Stack

- React 19, TypeScript, Vite, React Router, CSS
- Vitest + React Testing Library for automated unit and end-to-end workflow tests

## Environment Variables

Copy `.env.example` to `.env.local` if you want to override defaults:

```env
VITE_USE_MOCKS=true
VITE_API_BASE_URL=http://localhost:8080
```

- `VITE_USE_MOCKS=true`: Runs the app with `MockFestApiClient` using clearly labeled fictional demo data (`TECHSPARK26` and sample brochure).
- `VITE_USE_MOCKS=false`: Connects `HttpFestApiClient` to your Spring Boot backend at `VITE_API_BASE_URL` (see [docs/API_CONTRACT.md](docs/API_CONTRACT.md)).

## Run Commands

```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
```

## Key Routes

- `/` — Private Teacher Workspace (Brochure Review, Publish Student Link, Roster Selection, Permission Letter & WhatsApp Drafts)
- `/fests/:festId/roster` — Clean printable roster grouped by event
- `/apply/:publicCode` — Mobile-friendly Public Student Interest Form (demo link: `/apply/TECHSPARK26`)
