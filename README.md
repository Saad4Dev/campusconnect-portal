# CampusConnect

A standalone campus management and student engagement workspace built with React, TypeScript and Vite, with the original Spring Boot API retained for future integration.

**Live production:** [campusconnect-rho-indol.vercel.app](https://campusconnect-rho-indol.vercel.app/)

![CampusConnect desktop overview](docs/overview-desktop.png)

[Mobile preview](docs/overview-mobile.png)

## Explore the campus

Choose **Explore Demo** on the sign-in page. Student, faculty, administrator and department head experiences are available without registration. You can switch roles from the workspace header.

Northbridge University is an illustrative institution. All records and workflows in the public deployment are simulated. Changes persist in localStorage on the current browser and device; they are not shared with other visitors or sent to a university, employer or AI provider.

- Responsive workspace, campus page search, colour preference and mobile navigation.
- Dashboard with subject attendance charts, daily schedule, announcements, opportunities and personal tasks.
- Attendance records, subject analytics, staff single-student marking and bulk updates. Repeated marking updates an existing student/subject/date record.
- Weekly timetable with day and today filters, including weekend empty states.
- Searchable announcements, resources and career openings, with staff publication creation, editing and deletion.
- Local study guide, opportunity saves and simulated applications.
- Editable demo profile, campus event RSVPs, projects, alumni profiles, forum posts and replies, and lost-and-found listings.
- Clearly labelled scripted study companion with persistent conversation history. Uploaded file names can be selected, but contents are not processed in demo mode.

## Run and verify

Requires a supported Node.js version (the deployment uses Node 26).

```sh
cd frontend
npm ci
npm run dev
npm run build
npm run lint
npx playwright install chromium
npm test
```

Browser tests cover all four roles, direct navigation and refreshes, access controls, registration and sign-out, publication CRUD, validation, profile persistence, tasks, applications, discussions, RSVPs, attendance, scripted responses, console errors and responsive layouts at 1440, 768 and 390 pixels. Tests use a dedicated local port, 4287.

To run the same journeys against production:

```sh
cd frontend
TEST_BASE_URL=https://campusconnect-rho-indol.vercel.app npm test
```

Tests use isolated browser-local demo data. Screenshots and reports are written to `frontend/test-results/` and are excluded from Git.

## Architecture and backend reconnection

The existing page/API contracts are preserved. `frontend/src/lib/api.ts` selects a local Axios adapter by default. `demoService.ts` simulates authentication, role permissions, record validation, API reads and mutations without network requests. `storage.ts` provides safe JSON loading and persistent UI state. Routes are loaded on demand.

To reconnect the original Java backend, configure these frontend build-time variables:

```env
VITE_DEMO_MODE=false
VITE_API_BASE_URL=https://your-institution-api.example/api
```

Demo session markers are never attached as bearer credentials. The original controllers remain under `backend/src/main/java/com/campusconnect/`.

The backend uses Java 21, Spring Boot, Spring Security/JWT, JPA and an H2/MySQL-compatible datasource. Configure `JWT_SECRET` with a random secret of at least 32 characters before starting it:

```sh
mvn -f backend/pom.xml test
mvn -f backend/pom.xml spring-boot:run
```

Public backend registration always creates students, regardless of a submitted role; staff accounts must be provisioned through trusted administration. Emails are normalized before duplicate checks. Demo account seeding and the H2 console are disabled by default. Enable `DEMO_SEED=true` or `H2_CONSOLE_ENABLED=true` only for local development. Database, CORS and institution settings remain configurable in `application.yml`. The standalone frontend does not need a running backend.

The public demo is suitable for product exploration, not genuine institutional records. A real deployment still requires a durable database, trusted identity provisioning, operational controls and a configured live AI provider if desired. Clearing browser storage removes demo changes.

## Existing deployment

- GitHub: `Saad4Dev/CampusConnect`, production branch `main`.
- Vercel project: `campusconnect`, scope `saad4devs-projects`.
- Project ID: `prj_lTGENZmw5VuWU7qVawQwCLmTnRYa`.
- Root directory: `frontend`; framework: Vite; install: `npm ci`; build: `npm run build`; output: `dist`.
- `frontend/vercel.json` provides SPA routing and response security headers.

Both the supplied local source history and the destination repository's initial commit are retained through a merge, without force-pushing.

## Final product refinements

The workspace includes complete dark/light themes, an accessible profile menu, focus-managed mobile navigation, mobile page search, persistent announcement read state and keyboard/touch attendance chart details. Attendance registers are searchable, filterable and paginated rather than rendering every record. The timetable opens to today, while the full week remains available through its filter. Sign-in resumes a requested internal page.

Automated checks now also cover WCAG accessibility rules in both themes, staff forms and bulk attendance, keyboard focus, mobile navigation, and all portal pages at widths from 320 to 1920 pixels. Reduced-motion preferences are applied to React and SVG transitions. Social previews use the original local `social-card.svg` and rendered PNG, and the favicon matches the product identity. Unused starter artwork has been removed.
