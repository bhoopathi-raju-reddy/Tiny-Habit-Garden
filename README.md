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
- See a rolling seven-day completion chart and mini history for each habit.
- See the three closest growth milestones and open the full task list.
- Keep the garden dashboard compact, with expandable habit details and panes.
- See garden-wide milestone messages and a background that follows local time.
- Open the garden extras popup to preview two display-only upcoming features.
- Use optional example habits and a welcoming empty state.
- Get a clear first-plant invitation in empty task lists and gardens.
- Keep a guest garden in this browser, with no account required.
- Optionally create an account to sync habits through the Express API and
  SQLite database.
- Verify email addresses and reset passwords using single-use email links.
- Use the responsive interface with a keyboard, including Enter, Space, and
  Escape.
- Create every-day, selected-weekday or weekly-target habits, pause rest
  periods and review Progress history.
- Add categories, color tags and optional gentle in-browser reminders.
- Archive active habits in the Memory Grove and export or preview local backups.

## Public pages and navigation

The home page at `/` introduces the garden and shows local-week activity,
config-based rule summaries, plant previews, and a keyboard-friendly FAQ.
`/app` is the interactive dashboard; `/garden` and `/habits` provide full-page
views. The Plants gallery at `/plants` can be filtered by difficulty, and each
species opens a preview of its growth stages. `/how-it-works` explains the
configured rules, while `/about` describes the project and its original art.

The shared navigation links these pages, and direct links work in development
and in the production Express server. Edit page copy, navigation labels,
species descriptions, daily tips, and creator credits in
[`src/content/siteContent.ts`](./src/content/siteContent.ts). User-facing rule
summaries are derived by [`src/content/ruleCopy.ts`](./src/content/ruleCopy.ts)
from [`src/logic/constants.ts`](./src/logic/constants.ts), so changing a rule
also updates its explanatory copy.

## GitHub Pages

The Pages workflow builds only the static guest app. It sets
`VITE_STATIC_MODE=true` and `VITE_BASE` to the repository subpath, then
publishes the Vite `dist/` artifact. Static mode makes no API requests, keeps
guest data in this browser, and redirects account pages to Home with an
"Accounts are coming soon" message. Hash routes such as `/#/garden` support
deep links and refreshes on GitHub Pages.

Leave these build variables unset for local development and the Express
production build: `VITE_BASE` defaults to `/`, and accounts remain enabled.
The Pages workflow does not deploy or include the Express/SQLite backend.

## Habit tools

Easy and Medium habits can use every day, selected weekdays or a weekly target.
Hard goals remain daily-only. Schedule versions are append-only, while pause
ranges freeze health and do not count as missed. Check-ins on non-scheduled
days remain valid bonus completions and never change due status. Weekly streaks
count consecutive met Monday-start or Sunday-start weeks according to the
selected week setting.

The Progress view uses scheduled days for completion rates and shows extra
days separately. The last seven calendar days can be edited behind a visible
mode. Reminders need the app to remain open in a browser tab; there is no
service worker or push system. When notifications are denied or unavailable,
the app uses a quiet in-app fallback.

The Habits page provides category and difficulty filtering, local JSON
backups, CSV history export and restore preview. Replace and merge restore
actions are confirmed before data changes. All guest data remains on this
device.

## Desktop dashboard and habit form

At 1100px wide and 520px tall or larger, the garden uses a fixed-height
dashboard with a 5:8 task-list-to-garden split. The page itself does not scroll:
the task list scrolls inside its pane, while the garden scene, rolling seven-day
summary, and milestones stay visible. The garden pane is a vertical stack, and
its scene grows to use the available space. The garden and task panes can open
in keyboard-accessible full-screen dialogs.

Below either breakpoint, the dashboard stacks and the page uses a single
scrollbar; the task list no longer scrolls independently. Desktop screenshots
for visual review are saved under the git-ignored `review-screenshots/` folder.
At 900px and narrower, the site navigation collapses into a one-row menu and
the decorative brand tagline is hidden.

Collapsed task rows keep the check-in, plant, health, and streak visible. Open a
row for its history, progress, next growth milestone, goal details, rename,
remove, and replant actions.

Habit form fields depend on difficulty:

- Every habit has a trimmed name between 1 and 40 characters, a difficulty,
  and a plant selected from that difficulty's species.
- Easy and Medium habits can be ongoing or time-limited. They do not have goal
  or note fields. A time-limited Medium habit needs at least 20 inclusive
  calendar days.
- Hard habits need a goal of at most 80 characters and a deadline at least 46
  inclusive calendar days away. Their goal note is optional by default and is
  limited to 280 characters; change `GARDEN_RULES.goals.goalNoteRequired` to
  make it required.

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

Plant growth is derived from each habit's saved check-in dates. Existing guest
gardens keep their habits and history; on load, any older cached growth total
is reconciled to those dates. Account databases apply migration 007 to
recalculate the same cached total without changing completion records.

## Tests and checks

```sh
npm test
npm run typecheck
npm run build
```

For browser-level responsive and guest-flow checks, build a static guest bundle
and start Vite's preview server in one PowerShell terminal:

```powershell
$env:VITE_STATIC_MODE = "true"
Remove-Item Env:VITE_BASE -ErrorAction SilentlyContinue
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

In another terminal, run:

```powershell
$env:UI_BASE_URL = "http://localhost:4173/"
npm run test:ui
```

The Playwright check covers the empty list and garden states, filter clearing,
the guest example flow, garden scenes with 0, 7, and 60 plants, expanded scenes
at two viewport sizes, empty and populated pixel maps, map keyboard/pointer
controls, panning responsiveness, all local plant photos, preview content and
keyboard navigation, page-title focus, and the header at several widths. It
saves review images under `review-screenshots/`.

The test suite includes migration and data-preservation coverage, token
verification and reset flows, session expiry and revocation, rate limits,
authentication responses, habit ownership, and guest import behavior. There
is no separate lint script configured.

## Page transitions

Route transitions are configured in
[`src/config/pageTransitions.ts`](./src/config/pageTransitions.ts). The default
page effect is a 250 ms, 10 px fade-and-rise with ease-out timing. The optional
Home-to-dashboard garden wash is enabled by default and lasts 400 ms. Set
`enabled` or `homeToDashboard.enabled` to `false` to disable either effect.

Supported browsers use the native View Transitions API on the page-content
region; browsers without it use a CSS enter animation. Navigation remains
immediate if the native transition fails or reaches the 500 ms safety limit.
The persistent header and footer are outside the animated region. Same-page
hash changes, the first page load, and reduced-motion preferences skip route
animations.

## Garden rows and savings

The garden has seven configured visual rows: a one-slot savings rose at the
back, eight Hard slots, two 20-slot Medium rows, and three 20-slot Easy rows.
Active habits use a first-free stable slot in their tier. Terminal and archived
plants leave active slots and move to the memory grove. Active tier caps are
Easy 60, Medium 40, Hard 8, Savings 1, with an overall safety cap of 120.

A savings rose is ongoing and never reaches health states. Its amount is
self-reported in rupees, and no financial account data is collected. Petals
are replayed from start date and completion dates: misses remove one petal,
and two consecutive completions after a miss begin restoring one petal per
additional consecutive done day, capped at 60.

## Garden scene layout

The dashboard pane, expanded garden dialog, and `/garden` page share the same
scene component and coordinate system. The horizon is 38% down the measured
scene; the sky, ground band, plant bases, and deterministic ground scenery all
use that boundary. `src/utils/gardenSceneLayout.ts` calculates each plant's
scene-relative position and scale from the container dimensions, so resizing
the scene does not change the composition rules.

## Pixel garden map

The `/garden` page and expanded garden dialog offer a Map/Postcard switch. The
compact dashboard stays in its postcard view. The selected display mode is
stored separately from garden data, so changing views never rewrites habits or
check-in history.

The map uses a deterministic 89-by-41 tile layout with 16-pixel world tiles.
Easy plots are 2-by-2 tiles, Medium plots 3-by-3, Hard plots 4-by-4, and the
Savings Rose plot 3-by-3. Plants keep their configured tier-relative slots;
legacy plants without a slot receive a stable display-only assignment. The
canvas draws a pixel-art fallback when no optional sprite is available.

Drag to pan, use the wheel or pinch to zoom, or double-click to zoom in. The
map also supports arrow keys, `+`/`-` zoom, `0` to fit the garden, and Escape to
clear a selection. The canvas is decorative to screen readers; an accessible
plant list provides each plant's species, growth stage, health, and next
milestone. If the canvas cannot render, the saved garden remains available in
Postcard view.

### Garden Map decorations

Choose **Decorate** on the map to place cosmetic paths, fences, hedges,
streams, and props. Hand pans the map; Place and Erase work on the tile cursor
or in drag strokes. Arrow keys move the cursor, Enter or Space applies the
selected tool, and Escape leaves Decorate mode. Connecting pieces shape
themselves from their four neighbors; a path can cross a straight or end
section of fence or stream to make a gate or bridge. A crossing stays straight:
the map prevents changes that would leave it bent, and asks you to remove the
crossing first.

Only the reserved path lanes and outer grass margin are buildable. Soil plots,
the border, and other non-buildable ground stay protected. Decorations do not
change plant health, growth, capacity, or rewards. The catalog is unlimited in
this phase and the garden holds at most 500 placed pieces. Signpost labels are
trimmed to 24 characters and displayed as plain text.

Decorations are stored separately from habits and check-in history in this
browser's local storage. The versioned keys are
`tiny-habit-garden:decorations:v1:guest` and
`tiny-habit-garden:decorations:v1:account:<encoded-account-id>`. Account
decorations remain local to the current browser; they are not sent to the
account API or synchronized between devices. The first decoration format is
version 1, so there is no prior decoration data to migrate. Unsupported or
invalid saved data is left untouched and an error is shown instead of silently
replacing it.

Piece definitions live in `src/decor/catalog.ts`, placement and label rules in
`src/decor/placement.ts`, connection masks in `src/decor/shapes.ts`, and
configuration values in `src/decor/config.ts`. Procedural pixel placeholders
can be replaced with sprites through the decoration art manifest in
`src/decor/art.ts`.

## Plant facts and photos

The species list and visual palettes live in `src/logic/constants.ts`. To add a
species, add its typed ID, name, difficulty, art type, and colors there; then
add sourced botany facts in `src/content/plantFacts.ts`, including the common
and scientific names, family/type, origin, description, facts, care, maturity,
and habit-level explanation. Keep descriptions original and avoid medical
claims.

Photo and credit metadata live together in `src/content/plantPhotos.ts`. Use a
Wikimedia Commons image that permits redistribution, record its title, author,
license and license URL, source page, and useful alt text, then add the
attribution to `CREDITS.md`. Run `npm run plants:photos` to download and convert
the listed source images to local WebP files in `public/plants/photos/`. The
script enforces the per-image and total size limits. The preview uses the
configured base path, loads photos lazily, and falls back to original pixel art
when a photo is unavailable.

## Adding plant sprites later

Sprite packs should be placed in `assets-source/` or supplied through
`ASSET_SOURCE_DIR` / the `npm run plants:build -- <source-folder>` argument.
The build script creates `public/plants/<species>/<stage>.png` paths and
`public/plants/manifest.json`. It uses a three-layer fallback:

1. an exact species-and-stage source sprite;
2. a nearby stage or closest species sprite when an exact match is absent;
3. the existing original SVG plant art.

Raw packs and `asset-preview/` are gitignored. Only add processed sprites if
their license permits redistribution, and update `CREDITS.md` for every pack
that is used. The script currently has no image-processing dependency, so
recoloring or frame extraction is performed only as optional future work after
a pack is selected.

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
available for check-ins; the optional goal note is limited to 280 characters,
and reflection is offered after that date passes.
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
undoing a completion recalculates growth from the remaining completion
history, so a stage only reflects check-ins that are still saved.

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
