# CampusConnect Portal

A React + TypeScript campus portal with a separate, locally persisted guest preview and authenticated PostgreSQL workspaces.

## Production architecture

- Frontend: React, TypeScript, Vite, Material UI and Framer Motion.
- API: Node.js TypeScript REST handler in `api/index.ts`, deployed as a Vercel function. Zod validates mutation payloads.
- Database: dedicated Supabase project `xsnhwtasvujjqwzytcso`, region Mumbai. Versioned SQL is in `supabase/migrations`.
- Authentication: Supabase email verification, password login, rotating refresh sessions and password recovery. Brevo SMTP is configured on this project.
- Storage: private Supabase bucket. Signed uploads, 5 MB file limit, allowlisted document/image formats and owner-scoped access.
- Authorization: user JWT validation on the API; PostgreSQL RLS and column grants; administrator-controlled role assignment with audit records. Public signup always creates a student.

No service-role key is configured in the web app or production API. The API uses the caller's JWT so database policies remain effective. Local integration-test utilities require private owner credentials and must never be deployed with `.env.keys.local`.

## Real and guest data

Use **Explore Preview** to enter the student, faculty, administrator or department-head sample experience. Sample records live only in the browser; Reset preview restores fresh records with relative dates. The default student is Saad Shaikh.

Signing in with a real account uses the server API and separate database records. There is no import of fictional preview students, departments or events into real accounts. New students request department access; administrators approve membership and create courses, subjects and enrolments. Staff can manage attendance; department heads manage timetables; publications and community contributions are scoped by department. Private tasks, conversations, documents and applications persist in the database.

The study companion provides automated campus guidance from accessible records. It does not call a paid language model or analyse document contents.

## Local development

Use Node 22 or newer. Run `npm ci` and `npm --prefix frontend ci`.

Create a private `.env.server.local` with `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `CAMPUS_APP_URL`. Never commit environment files. Start the API with `npm run dev:api`; start Vite with `npm --prefix frontend run dev -- --port 4287`.

`npm run build` checks server and frontend TypeScript and builds the frontend. `npm run lint` checks the frontend. `npm --prefix frontend test` runs browser tests. The account integration suite requires privately provisioned fixtures; it skips when they are absent. `scripts/verify-backend.mjs` and `scripts/verify-auth.mjs` exercise the dedicated project using local owner credentials.

## Deployment

Official repository: `Saad4Dev/campusconnect-portal`. Vercel project: `saad4devs-projects/campusconnect-portal`. Root configuration is `vercel.json`. Production variables: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `CAMPUS_APP_URL`. Pushes to main trigger production builds.

The original CampusConnect history was merged into the new repository without rewriting either history. The original CampusConnect and SkinAlyze repositories and deployments are separate.

## Operations and limits

The design uses free-tier services and no paid model API. Provider quotas and eligibility apply. Supabase free projects can pause after inactivity; storage, email and database quotas are finite. API limits are 120 authenticated reads and 30 writes per minute per profile. Tasks, conversations and interactions have per-account record limits. Files are limited to 50 per account; the provider's project-wide storage allowance also applies. Database policies enforce institution and ownership boundaries independently of frontend controls.

The initial administrator must be provisioned by the project owner after verifying their identity. Never grant privileged roles through signup metadata. Leaked-password screening is not enabled; use strong unique passwords. Email inbox delivery must be checked with a controlled mailbox, separately from token-flow tests.
