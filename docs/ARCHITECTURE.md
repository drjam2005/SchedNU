# Architecture
## Current M2–M3 implementation
The Vite dev and preview middleware accepts same-origin loopback JSON POSTs at /api/planner. It starts a short-lived Python standard library worker and terminates it on disconnect. The frontend drops canceled requests. A single SQLite snapshot is keyed by CSV digest. Reload CSV validates the snapshot without clearing the plan. Versioned browser storage separates demo and CSV plans. It stores plan settings and offering presence flags without storing the catalog.

The independent scheduler uses bounded depth-first search, prunes irreversible conflicts as sections are added and evaluates daily idle limits on completed combinations. It retains the top requested results and labels deadline-limited searches incomplete. Default and extended budgets are 3 and 12 seconds. Instructor matches rank before preset metrics. Independent course and general pools are searched by actual enrollment combination. The scheduler counts assignment variants and expands only the requested page. A selected section includes all its CSV rows. No cross-section associations are inferred. The current backend replaces the proposed FastAPI and CP-SAT dependencies while those packages are unavailable.

## Target architecture
React and TypeScript render local assets using Tailwind, shadcn/ui and Lucide. During development Vite serves the demo. For Windows distribution a PyInstaller launcher starts FastAPI on loopback, serves the compiled app and opens the default browser. Restrict host and origin, require a per-launch session for local API calls and stop workers on exit.

## Boundaries
Playwright maintains isolated browser sessions. Parse permitted cells locally with BeautifulSoup/lxml where needed. CSV and portal adapters produce the same normalized model. SQLite transactions replace complete term snapshots. Profiles own plans and personal data. Never share a snapshot across profiles without equivalent access.

FastAPI submits immutable planning requests to a cancellable Python worker. OR-Tools CP-SAT selects offerings using boolean variables, meeting conflicts, ordered daily sequences and priority objectives. Discard stale results by request ID. Independently validate results before presentation and export. Keep feasible and proven optimal statuses distinct.

## Operations
Manual updates with versioned migrations. Version .schednu archives and validate imports. Include plans, preferences, custom entries and selected offering data. Exclude sessions. Bundle assets locally. No external service during planning.
