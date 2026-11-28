# Tiny Habit Garden

Tiny Habit Garden is a cozy, browser-based habit tracker where small daily
check-ins help a little garden grow. It is designed to feel encouraging: missed
days are simply a chance for a plant to rest, never a reason for guilt.

## Features

- Add, rename, complete, undo, and remove habits.
- Watch each habit grow from a seed to a bloom as completions add up.
- Track a gentle streak with one grace day.
- See a seven-day completion chart and mini history for each habit.
- Start with optional example habits.
- Keep all habit data in this browser's local storage; there are no accounts or
  backend services.
- Use the responsive interface with a keyboard, including Enter, Space, and
  Escape.

## Set up and run

Use Node.js 22.12 or newer, then run:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite.

## Tests and checks

```sh
npm test
npm run typecheck
npm run build
```

## How plant growth works

Each habit has one plant. Its stage is based on the total number of recorded
completions:

| Total completions | Plant stage |
| ---: | --- |
| 0 | Seed |
| 1–3 | Sprout |
| 4–9 | Leafy plant |
| 10 or more | Bloom |

Streaks are separate from plant growth. One missed day is a grace day; the
streak continues if the habit is completed again before two missed days occur
in a row. Missed days never reduce a plant's stage. Undoing a check-in removes
it from completion history but preserves the highest growth stage already
reached.

Growth and streak thresholds are centralized in
[`src/logic/constants.ts`](./src/logic/constants.ts). Change that file to adjust
the stage boundaries, grace-day count, or maximum habit-name length.

## Project structure

```text
src/
  components/  React UI, including plant art and habit cards
  hooks/       Habit storage and local-day hooks
  logic/       Typed, pure habit, streak, stage, and summary functions
  styles/      Design tokens and responsive styles
  utils/       Versioned local-storage parsing and validation
```

Habit data is stored under the versioned key `tiny-habit-garden:v1`. Invalid
saved data falls back to an empty garden with a gentle notice.
