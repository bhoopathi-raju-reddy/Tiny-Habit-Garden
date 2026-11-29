# Tiny Habit Garden

Tiny Habit Garden is a cozy, responsive habit tracker where small daily
check-ins help a little garden grow. Missed days are a chance for a plant to
rest, never a reason for guilt.

## Features

- Add, rename, complete, undo, and remove habits.
- Choose a difficulty, goal window, and plant species for each new habit.
- Grow species-specific pixel plants through difficulty-aware stages.
- Let plants rest and recover without losing any growth already reached.
- Reflect on Hard goals after their deadline and replant a fresh season.
- Track a gentle streak with one grace day.
- See a seven-day completion chart and mini history for each habit.
- See garden-wide milestone messages and a background that follows local time.
- Open the garden extras popup to preview two display-only upcoming features.
- Use optional example habits and a welcoming empty state.
- Keep a guest garden in this browser, with no account required.
- Optionally create an account to sync habits through the Express API and
  SQLite database.
- Verify email addresses and reset passwords using single-use email links.
- Use the responsive interface with a keyboard, including Enter, Space, and
  Escape.

## Set up and run locally

Use Node.js 22.12 or newer.

Install dependencies:

```sh
npm install
```

Copy `.env.example` to `.env`. The example values run the API locally without
SMTP; authentication links are printed in the API terminal during development.

PowerShell:

```powershell
Copy-Item .env.example .env
```

macOS/Linux:

```sh
cp .env.example .env
```

Run the API and frontend in separate terminals:

```sh
npm run server:dev
```

```sh
npm run dev
```

Open the Vite URL, normally `http://localhost:5173`. Vite proxies `/api`
requests to the API on port 3001. Keep the frontend origin consistent with
`APP_BASE_URL`; Origin checks intentionally reject other origins.

Database migrations run automatically at API startup. There is no separate
migration command.

## Tests and checks

```sh
npm test
npm run typecheck
npm run build
```

The test suite includes migration and data-preservation coverage, token
verification and reset flows, session expiry and revocation, rate limits,
authentication responses, habit ownership, and guest import behavior. There
is no separate lint script configured.

## Guest and account data

Guest habits stay in this browser's local storage under
`tiny-habit-garden:guest:v2`. Older guest data under
`tiny-habit-garden:guest:v1` or `tiny-habit-garden:v1` is upgraded to the
guest-only key when the app loads. Guest data is not deleted when signing in
or out.

Account habits are stored in SQLite on the API server; they are not saved to
browser local storage. Account data is kept in memory while signed in and
cleared from the browser when signing out. On the first verified sign-in only,
the server can atomically import the guest garden if the account has no habits.
The import has server-enforced size limits and can only be used once.

## How plant growth works

Each habit has one plant. Ongoing Easy habits use total completions:

| Total completions | Plant stage |
| ---: | --- |
| 0 | Seed |
| 1-3 | Sprout |
| 4-9 | Leafy plant |
| 10 or more | Bloom |

Difficulty and plan also set the configured growth milestones:

| Difficulty and plan | Growth stages |
| --- | --- |
| Easy, ongoing | Seed → Sprout (1) → Leafy plant (4) → Bloom (10) |
| Medium, ongoing | Seed → Sprout (1) → Young plant (7) → Shrub (21) → Small tree (46) |
| Easy, timed | Sprout (>0%) → Leafy plant (25%) → Bloom (60%) |
| Medium, timed | Sprout (>0%) → Young plant (15%) → Shrub (>40%) → Small tree (75%) |
| Hard, timed | Sprout (>0%) → Sapling (10%) → Young tree (30%) → Growing tree (60%); Big tree after the goal is reached |

Percentages are based on completed days in the inclusive goal window. For
Medium timed goals, exactly 40% remains Young plant; Shrub begins above 40%.
Timed Medium goals need at least 20 calendar days and Hard goals at least 46.
Hard goals also require a short written goal. The deadline date is still
available for check-ins; reflection is offered after that date passes.
Reaching the goal grows the plant into a Big tree.

Health and streaks are separate from growth. A missed day can make a plant
thirsty, wilting, or resting at these missed-day thresholds:

| Difficulty | Thirsty | Wilting | Resting |
| --- | ---: | ---: | ---: |
| Easy | 3 | 7 | 14 |
| Medium | 3 | 5 | 7 |
| Hard | 1 | 2 | 4 |

A later completion improves health by one state. An unfinished current day is
not counted as missed. A resting plant stays in the garden and can be replanted
as a new season. None of these health states reduce a plant's stage, and
undoing a completion preserves its highest stage.

One missed day is a streak grace day; the streak continues if the habit is
completed again before two missed days occur in a row. The garden background
changes with local morning, afternoon, evening, and night.

Garden growth, health, date, and time-of-day thresholds are centralized in
[`src/logic/constants.ts`](./src/logic/constants.ts). Change
`PLANT_STAGE_THRESHOLDS` or `GARDEN_RULES` there to adjust stage boundaries,
missed-day thresholds, the one-day grace rule, or local-time slots. The optional
80% Flourished badge is disabled by default and does not change plant stages.
Account security limits, token lifetimes, session durations, import caps, and
request limits are centralized in
[`server/src/securityConfig.ts`](./server/src/securityConfig.ts).

## Server migrations

Numbered SQL migrations live in `server/migrations/`. At startup, the API reads
them in version order, applies each unapplied migration in its own transaction,
and records it in `schema_migrations`. Existing rows are preserved by
forward-only migrations. SQLite foreign keys and WAL mode are enabled on each
database connection.

## Environment variables

`.env.example` lists every environment variable used by the app:

- `PORT`: API port; defaults to 3001.
- `NODE_ENV`: use `development` locally and `production` for a deployment.
- `DATABASE_PATH`: SQLite file path; defaults to
  `./data/tiny-habit-garden.sqlite`.
- `SESSION_SECRET`: required in production and must contain at least 32
  characters.
- `APP_BASE_URL`: public frontend origin used for links and Origin validation.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`,
  `SMTP_FROM`: optional in development, required in production for verification
  and password-reset email.
- `TRUST_PROXY`: set to `true`, `false`, or the appropriate Express
  trust-proxy value (for example `1`) for the hosting network.

Production startup fails if required secrets, HTTPS `APP_BASE_URL`, or SMTP
settings are missing or invalid. Production email links are sent via SMTP and
are never logged. The API also enables Helmet security headers, limits request
body sizes, and checks the `Origin` of state-changing requests against
`APP_BASE_URL` as its CSRF defense.

Rate limits are configurable in `server/src/securityConfig.ts`. They are kept
in memory, so they are suitable for a single API instance; use a shared rate
limit store before running multiple instances.

## Production and deployment notes

No hosting target has been chosen and nothing has been deployed. Before any
production deployment:

- Use HTTPS and set `APP_BASE_URL` to the exact public frontend origin.
- Set a unique, random `SESSION_SECRET` of at least 32 characters.
- Configure authenticated SMTP and protect its credentials.
- Configure `TRUST_PROXY` only for the actual trusted proxy topology.
- Store the SQLite database on persistent disk, not ephemeral storage.
- Back up the SQLite database regularly and test restoring those backups.
- Build the frontend and server with `npm run build`; run the API with
  `npm run server:start` after configuring the production environment.
- Review logs and operational monitoring without recording email links,
  passwords, session IDs, or raw tokens.

## Project structure

```text
src/
  api/          Account API client
  components/   React UI, plant art, milestone cards, and account forms
  hooks/        Guest/account state, local date, and time-of-day updates
  logic/        Typed habit, health, growth-stage, and summary rules
  styles/       Design tokens and responsive styles
  utils/        Local-storage parsing and validation
server/
  migrations/   Ordered SQLite migrations
  src/          Express API, authentication, sessions, and database logic
```
