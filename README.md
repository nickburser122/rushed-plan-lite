# Mashwar · مشوار — weekly visit solver

Static, dependency-free scheduler that builds a weekly facility-visit plan in the browser with a native JavaScript solver.

## Entry
- `index.html` — the whole app
- `js/solver.js` — `solvePlan(config)`; runs in a Web Worker, falls back to the main thread
- `js/app.js` — UI, state, persistence
- `css/style.css` — identity, light / dark / system theme, self-hosted `@font-face` rules
- `fonts/` — Readex Pro and Reem Kufi variable fonts (latin, latin-ext, arabic), served locally
- `sw.js` — service worker that precaches every file of the app
- Brand mark (favicon + header): an M drawn as a route between two stops; tapping it in the header returns to the top of the page

## Features
- Week: switch days on/off, per-day max places (blank = global default)
- Places: count per class (Main / Contracted), Near · Mid · Far toggle, fixed or automatic day, gender mix and seat counts per place
- People: pool, gender, target visits, off days, in/out for the week, general favor (Any · Near · Mid · Far)
- Rules: must go to · never goes to · never with · always with, each one Strict or Loose (tap its tag to switch); is near · is far from override a place's distance for one person
- Tap a name in the plan to pin it, block it from that place, or mark that day off; "fix day" locks a place's day
- Settings, each with its own strictness: back-to-back days (never / avoid / allow), near-only days (strict / prefer / off), distance favors (strict / prefer / off), gender mix (strict / prefer), max places per day (strict / prefer), visit targets (strict / prefer); plus favored class, minimal-change strength, team sizes, effort, live solve
- Re-solving keeps the current plan as a baseline and minimizes changes; Reshuffle produces a different plan
- When a week is impossible the best-effort plan is shown with every broken strict rule listed; unmet loose preferences sit in a collapsed list
- Arabic text output (`اليوم: الموقع — اسم - اسم`) with copy button
- `Ctrl/Cmd + Enter` solves
- No native widgets: custom dropdowns (keyboard: arrows, Home/End, Esc), switches, steppers and a two-tap reset

## Solver
Simulated annealing with restarts over two variable sets (place → day, seat → person). Strict rules cost 1000 each, loose rules 45–50, distance favors 14 per step, other preferences 2–60, so a zero-conflict plan always wins when one exists.

- Distance: a place is near / mid / far for everyone unless an "is near / is far from" rule overrides it for one person
- Near-only days: far places are out; once any place is near for a person, only near ones count for them
- Changing a favor, a place's distance or a rule's strictness re-solves with the minimal-change weight eased, so the preference shows up without a reshuffle

## Offline
No CDN or third-party requests: fonts, styles and scripts are all in this repository. On the first visit `sw.js` precaches the page, CSS, both scripts and all six font files; after that the app loads and solves with no network. Online, pages and scripts are fetched network-first so updates show immediately, with the cache as fallback; fonts are served cache-first. Service workers need HTTPS or `localhost`, so offline mode does not apply when the file is opened from disk or inside a sandboxed preview frame. When adding a file, list it in `CORE` in `sw.js` and bump the `v1` cache suffix.

## Storage
`localStorage` key `mashwar.v1` (configuration, theme, last plan). No server, no tables. Plans saved by the earlier version load unchanged: places default to Mid, people to Any, rules to Strict.

## Not implemented
- Import / export of configurations
- Strict / loose per person for distance favors (one global setting today)
