# Plan: building the Accountable MVP

This plan turns `docs/spec.md` into an order of work. The spec says what to build, and this plan says in what order, in which files, and how we'll know it works. Where the plan and the spec disagree, the spec wins.

**Assumptions:**

- The spec's four concerns, now its open questions in section 4, are still waiting for the owner's answer. Concern numbers in this plan are those open questions' numbers. This plan takes the proposed answer to each one, as the spec already does in R32 and section 3.5. Risk 8 lists what changes if the owner decides otherwise.
- The owner makes the commits. Each phase ends at a **checkpoint**: `npm test` passes and the phase's screens have been looked at in Chrome. That's a good moment to commit.
- Nothing is built that isn't in the spec. Anything listed in spec section 2.12 stays out.

---

## 1. Files that change

Everything below is new unless it's marked **changed**. The layout follows spec section 3.1. The phase column says when each file first appears (see section 2).

### 1.1 Repository root

| Path | Purpose | Phase |
|---|---|---|
| `package.json` | npm workspaces `["frontend"]`. Scripts: `dev`, `test`, `seed`, `postinstall` (runs `uv sync`), plus `test:types`, `test:web`, `test:api` and `test:e2e`, which `test` runs in that order and stops at the first failure. Dev dependencies: `concurrently`, `@playwright/test`, `@axe-core/playwright`. | 0 |
| `package-lock.json` | Pinned npm versions | 0 |
| `pyproject.toml` | Python 3.12. Dependencies: `fastapi`, `uvicorn`, `pydantic`, `email-validator`, `sqlalchemy`, `alembic`, `tzdata`. Dev group: `pytest`, `httpx`. Hatchling builds `backend/accountable` as a package, so `uv run python -m accountable.…` works from the root. pytest settings: `testpaths = ["backend/tests"]`. | 0 |
| `uv.lock` | Pinned Python versions | 0 |
| `.python-version` | `3.12` | 0 |

The npm scripts use only `uv run …`, `npm run …`, `concurrently`, `playwright` and `&&`, so they behave the same on Mac, Linux and Windows. Environment variables are read in code, never set with shell syntax.

### 1.2 Backend: `backend/`

| Path | Purpose | Phase |
|---|---|---|
| `alembic.ini` | Points Alembic at `backend/migrations` | 1 |
| `accountable/__init__.py` | Package marker | 0 |
| `accountable/config.py` | Reads `ACCOUNTABLE_DB_PATH`, `ACCOUNTABLE_API_PORT` and `ACCOUNTABLE_WEB_PORT`, with the spec's defaults. Uses the standard library only. Creates `data/` and `data/backups/` when needed. | 0 |
| `accountable/main.py` | `create_app()`: mounts the routers under `/api` and registers the error handlers that produce the 404, 409, 422 and 500 shapes in spec 3.4. Pydantic's messages are turned into the plain messages from spec 2.9. Unexpected errors are logged with detail and return the plain 500 message. | 0 |
| `accountable/prepare.py` | `python -m accountable.prepare`. Notes whether the database file exists, runs `alembic upgrade head`, and loads the sample data only if the file didn't exist before (R37). | 0, 1, 2 |
| `accountable/serve.py` | `python -m accountable.serve`. Runs Uvicorn on `127.0.0.1` at the API port (R44). | 0 |
| `accountable/db.py` | Creates the SQLAlchemy engine. Every connection turns on `foreign_keys`, `journal_mode=WAL` and a `busy_timeout`. Provides one transaction per request as a FastAPI dependency. | 1 |
| `accountable/clock.py` | A `Clock` protocol (`now()` in UTC), `SystemClock`, `FixedClock` for tests, and a `today` dependency that reads `X-Time-Zone` with `zoneinfo`. A missing or unknown zone falls back to UTC. | 1 |
| `accountable/errors.py` | Domain errors: `NotFound(message)`, `Blocked(message, blockers)` and `FieldErrors({field: message})`. `main.py` maps them to 404, 409 and 422. | 1 |
| `accountable/tables.py` | SQLAlchemy Core `Table` definitions for spec 3.3, with the CHECKs and indexes. Includes a `UtcDateTime` type that stores naive UTC and always returns aware UTC. | 1 |
| `accountable/rules.py` | Pure functions with no FastAPI or SQLAlchemy imports: stage order and default probabilities, `apply_stage_change`, `is_late`/`days_late`, `follow_up_bucket`, `in_board_window`, `should_promote`, `furthest_stage`, `position_between` and `renumber`, `expected_revenue` (with one rounding rule), and `last_12_months` in a given zone. | 1 |
| `accountable/queries/lists.py` | Shared list helper: escapes `%` and `_` in search terms, allows only whitelisted sort columns, always sorts by `id` last for stable pages, caps `page_size` at 100, and returns `{items, total}`. | 4 |
| `accountable/queries/organizations.py` | Table query with the contacts count, open deals count and open value. Page, options and industries queries. | 4 |
| `accountable/queries/contacts.py` | Table query with counts per status. Page, options by organization. | 5 |
| `accountable/queries/deals.py` | Table query with the `show` filter, page, the stage's lowest and highest positions, and renumbering. | 6 |
| `accountable/queries/stage_changes.py` | Insert and list stage changes | 6 |
| `accountable/queries/activities.py` | Insert, update, delete and count activities | 7 |
| `accountable/queries/timeline.py` | `union_all` of activities and stage changes for a deal, or for a contact plus the deals where they're the main contact. Keyset paging on (time, kind, id). | 7 |
| `accountable/queries/dashboard.py` | The dashboard's aggregates, with month boundaries passed in as UTC instants | 9 |
| `accountable/services/organizations.py` | Unique names ignoring capitals, adding `https://` to websites, delete check and blockers | 4 |
| `accountable/services/contacts.py` | Statuses, and blocking an organization change while the contact is a main contact (Concern 1, as a 422 on `organization_id`). Delete check. | 5 |
| `accountable/services/deals.py` | Create, edit and move. Uses `rules.apply_stage_change`, records stage changes, puts the deal at the top of its column, promotes the main contact, checks the main contact's organization, and handles positions and renumbering. Each save returns `promoted_contact`. | 6 |
| `accountable/services/activities.py` | Log, edit and delete activities. Done is forced off when there's no follow-up date. Builds the timelines. | 7 |
| `accountable/services/pipeline.py` | Columns, cards and figures (R21 to R24) | 8 |
| `accountable/services/dashboard.py` | Every figure in R8 to R14, in one response | 9 |
| `accountable/api/deps.py` | Shared dependencies: connection, clock, today | 1 |
| `accountable/api/health.py` | `GET /api/health` | 0 |
| `accountable/api/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `pipeline.py`, `dashboard.py` | One router per section, with its Pydantic request and response models. Text is trimmed and an empty optional field becomes null. Routes stay thin. | 4 to 9 |
| `accountable/seed/data.py` | Fixed fictional names: organizations, industries, people, job titles, deal names and activity descriptions | 2 |
| `accountable/seed/generate.py` | Builds the sample data in R36 from `random.Random(<fixed seed>)` and a `today`. Backdates `created_at`, stage history and activities so the charts and funnel look alive. | 2 |
| `accountable/seed/load.py` | Empties the data tables and inserts the sample data in one transaction. Leaves `alembic_version` alone. | 2 |
| `accountable/seed/backup.py` | Copies the database with SQLite's online backup API, which is safe while the app is running in WAL mode, to `data/backups/accountable-YYYY-MM-DD-HHMMSS.db` | 2 |
| `accountable/seed/__main__.py` | `npm run seed`: back up, print the path, reload (R38) | 2 |
| `migrations/env.py`, `migrations/script.py.mako` | Alembic setup, with `render_as_batch=True` so later SQLite table changes work | 1 |
| `migrations/versions/0001_initial.py` | The five tables, CHECKs, foreign keys and indexes, written with Alembic's table operations, not SQL | 1 |
| `tests/conftest.py` | Migrates a template database once per session and copies it for each test. Provides a `FixedClock`, a `TestClient` with dependency overrides, and small factories for each record. Refuses to run against the default `data/accountable.db`. | 1 |
| `tests/volume_data.py` | Generates 2,000 organizations, 5,000 contacts, 2,000 deals and 20,000 activities in realistic proportions | 2 |
| `tests/test_*.py` | See section 4 | 1 to 10 |

### 1.3 Frontend: `frontend/`

| Path | Purpose | Phase |
|---|---|---|
| `package.json` | Dependencies: `react`, `react-dom`, `react-is` (needed by Recharts), `react-router`, `@tanstack/react-query`, `@tanstack/react-table`, `react-aria-components`, `react-hook-form`, `@hookform/resolvers`, `zod`, `recharts`, `@hello-pangea/dnd`, `lucide-react`, `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono`. Dev dependencies: `vite`, `@vitejs/plugin-react`, `typescript`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `@types/react`, `@types/react-dom`. | 0 |
| `index.html` | `lang="en-GB"`, title "Accountable" | 0 |
| `vite.config.ts` | Host `127.0.0.1`, port from `ACCOUNTABLE_WEB_PORT`, `strictPort`. Proxies `/api` to `http://127.0.0.1:<ACCOUNTABLE_API_PORT>`, written as `127.0.0.1` and never `localhost`. Opens the browser unless `ACCOUNTABLE_OPEN=0`. A small plugin prints "Accountable is running at http://localhost:5173" once the server is listening. Vitest settings: jsdom and a setup file. | 0 |
| `tsconfig.json` | Strict mode | 0 |
| `src/main.tsx`, `src/App.tsx` | Fontsource imports for the weights in use. Providers: `QueryClientProvider` (no retries on 4xx), React Aria's `I18nProvider locale="en-GB"`, the router, and the toast region. | 0, 3 |
| `src/routes.tsx` | React Router in library mode, not framework mode: `/`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`, and a catch-all. Each has an error element. | 3 |
| `src/styles/tokens.css` | Every token in spec 3.5: colours, stage colours and tints, fonts, sizes, radii, shadows and the focus ring | 3 |
| `src/styles/global.css` | Reset, base type, focus outline on every focusable element, skip link | 3 |
| `src/api/client.ts` | Typed `fetch` wrapper. Sends `X-Time-Zone` from `Intl.DateTimeFormat().resolvedOptions().timeZone`. Turns responses into an `ApiError` with a kind: `validation`, `not-found`, `blocked`, `server` or `unreachable`. Network errors and non-JSON 5xx responses from the Vite proxy count as unreachable. | 3 |
| `src/api/types.ts`, `src/api/keys.ts` | Response types and query keys | 3 |
| `src/api/organizations.ts`, `contacts.ts`, `deals.ts`, `activities.ts`, `pipeline.ts`, `dashboard.ts` | TanStack Query hooks. Mutations invalidate every view they affect: tables, pages, timelines, pipeline and dashboard. | 4 to 9 |
| `src/lib/format.ts` | Dates (`en-GB`), times (24-hour), money (`Intl.NumberFormat('en-US', USD, 0 decimals)`), short money for chart axes, percentages, "Today, 14:05" | 3 |
| `src/lib/stages.ts` | Stage order, labels, default probabilities and token names, matching `rules.py` | 4 |
| `src/lib/validation.ts` | Zod schemas for each form, with the exact messages from spec 2.9. Money parsing ("$12,500" and "12500"). | 4 to 7 |
| `src/lib/followups.ts` | Due labels ("3 days overdue", "Today", "Fri 12 Dec") and the dashboard's grouping | 7 |
| `src/lib/pipelineFigures.ts` | Moves a card in the cached board and recalculates column and board figures, using the same rounding as `rules.expected_revenue` | 8 |
| `src/lib/useUrlState.ts` | Keeps search, sort, direction, page and filter in the address (R1) | 4 |
| `src/lib/toast.ts` | The app's only access to React Aria's `UNSTABLE_ToastQueue`, so it can be replaced in one place | 3 |
| `src/components/AppShell.tsx`, `NavRail.tsx` | Skip link, the 88px Midnight rail with the mark and the five sections, the main area | 3 |
| `src/components/PageHeader.tsx`, `Panel.tsx`, `EmptyState.tsx` | Layout pieces from spec 3.5 | 3 |
| `src/components/ErrorBoundary.tsx`, `NotFound.tsx`, `ServerBanner.tsx` | R6 and the wording in spec 3.6 | 3 |
| `src/components/DataTable.tsx` | TanStack Table v9 with manual sorting and paging, rendering a plain `<table>`: sortable headings with arrows and `aria-sort`, 48px rows, a name link, and labelled Edit and Delete icon buttons | 4 |
| `src/components/SearchBox.tsx`, `Pager.tsx`, `SegmentedFilter.tsx` | Search as you type, "1–50 of 1,240" with Previous and Next, and the status and deal filters | 4, 5 |
| `src/components/FormDialog.tsx` | 560px dialog: title, fields, Cancel and Save. Focus moves to the first invalid field, server 422s show beside their fields, the dialog stays open when a save fails, and focus goes back where it was on close. | 4 |
| `src/components/fields/*.tsx` | React Aria fields wired to React Hook Form through `Controller`: `TextField`, `TextAreaField`, `SelectField`, `ComboBoxField` (async, from the options endpoints), `DateField`, `DateTimeField`, `MoneyField`, `PercentField` | 4 to 7 |
| `src/components/DeleteDialog.tsx` | Calls delete-check. Either lists up to 10 blockers as links, with "and 4 more", and offers only Close, or says what goes with the record and offers Delete and Cancel. A 409 on delete switches it to the blocked view. | 4 |
| `src/components/forms/OrganizationForm.tsx`, `ContactForm.tsx`, `DealForm.tsx` | The three record forms | 4, 5, 6 |
| `src/components/StageChip.tsx`, `StatusChip.tsx`, `LateBadge.tsx`, `FollowUpChip.tsx` | Chips and badges, styled as in spec 3.5 | 5 to 7 |
| `src/components/Timeline.tsx`, `LogActivityPanel.tsx`, `ActivityDialog.tsx` | R26 to R28 | 7 |
| `src/components/StageBar.tsx` | One bar split by open stage, with its key. Used on the dashboard and above the board. | 8 |
| `src/components/pipeline/PipelineBoard.tsx`, `PipelineColumn.tsx`, `DealCard.tsx` | `@hello-pangea/dnd` board, columns and cards, with plain-English screen-reader announcements | 8 |
| `src/components/charts/RevenueBarChart.tsx`, `AddedWonLineChart.tsx` | Recharts, each with a title, a screen-reader summary, a legend and keyboard-reachable tooltips | 9 |
| `src/components/charts/SalesFunnel.tsx` | Centred HTML and CSS bars, as in Mockup B, marked up as a list | 9 |
| `src/components/FollowUpList.tsx`, `RecentActivity.tsx` | The "Your day" panel | 9 |
| `src/pages/Dashboard.tsx`, `Organizations.tsx`, `OrganizationPage.tsx`, `Contacts.tsx`, `ContactPage.tsx`, `Deals.tsx`, `DealPage.tsx`, `Pipeline.tsx`, `NotFoundPage.tsx` | One file per screen | 3 to 9 |
| `src/test/setup.ts` | jest-dom matchers and cleanup | 0 |
| `src/**/*.test.ts(x)` | See section 4 | 0 to 9 |

Styling uses CSS Modules (built into Vite) next to each component, with values from `tokens.css` only.

### 1.4 End-to-end tests: `e2e/`

| Path | Purpose | Phase |
|---|---|---|
| `playwright.config.ts` | `channel: 'chrome'`, `workers: 1`, `timezoneId: 'Europe/London'`, `locale: 'en-US'` (to prove date fields read dd/mm/yyyy whatever Chrome's language). Two `webServer` entries, prepare-and-serve and the frontend, on ports 8100 and 5273 with `ACCOUNTABLE_OPEN=0` and `reuseExistingServer: false`. Each run gets a fresh database under the OS temp folder. The path is stored in `process.env` the first time the config loads, so workers that load it again see the same value. | 0 |
| `support/fixtures.ts` | An `api` fixture that creates records over HTTP with unique names. An automatic fixture that fails any test with a browser console error. Date helpers in Europe/London. | 0, 4 |
| `tests/*.spec.ts` | See section 4 | 0 to 10 |

### 1.5 Documents

| Path | Change | Phase |
|---|---|---|
| `docs/STATUS.md` (**changed**) | A line per finished phase. In Phase 10, the install steps (Node.js 24+, uv and Chrome on Mac, Linux and Windows), `npm install`, `npm run dev`, `npm run seed` and `npm test`, where the data and backups live, and how to stop the app. | Every phase |
| `docs/spec.md` | Unchanged, unless the owner answers a concern differently (Risk 8) | — |
| `README.md`, `docs/changes/mvp/intent.md`, `docs/mockups/*` | Unchanged | — |
| `.gitignore` | Unchanged: it already ignores `*.db`, so `data/accountable.db` and the backups stay out of git | — |

---

## 2. Order of work

Each phase builds on the one before and ends at a checkpoint. The backend comes first in each phase, then the frontend, then the end-to-end tests. Write each phase's unit tests alongside its code and run them as you go. Before using an API from TanStack Table, React Router, Vite, Vitest, Zod or React Aria, read the current docs: their latest major versions differ from most published examples (Risk 3).

### Decisions this plan makes

These fill gaps the spec leaves to the builder. Rejected options are noted so they aren't reopened by accident.

- **Starting up.** `npm run dev` runs `uv run python -m accountable.prepare`, then starts `serve` and the Vite server together with `concurrently -k`. Migrations and first-start seeding finish before the browser opens. Rejected: migrating inside the Uvicorn process, because the browser could open before the data is ready.
- **Installing.** `postinstall` runs `uv sync`, so `npm install` installs the Python packages too. Playwright uses the installed Chrome, so no browser download is needed.
- **No reload in `serve`.** The person running the app is a salesperson, not a developer.
- **Changing a main contact's organization** (Concern 1) is a 422 on `organization_id` with the spec's message, so it appears beside the field (R3).
- **Status counts** on the contacts table follow the current search but ignore the status filter, so each tab shows how many it would show.
- **Rules live in two places.** Probabilities and validation messages are kept in `rules.py` and Pydantic on the server, and in `stages.ts` and Zod in the browser, and each side is tested against the spec's exact values. Rejected: a shared JSON file across two languages, which adds a build step for a dozen fixed values.
- **Funnel and stage bar** are plain HTML and CSS, as in the mockup. Rejected: Recharts' funnel chart, which doesn't draw the mockup's centred bars with labels on both sides. Recharts draws the bar and line charts.
- **Moving a card in the browser.** The browser reorders its cached board and recalculates the figures right away. It sends `{stage, above_id, below_id}` and refetches afterwards. The server alone works out positions.
- **Data for the end-to-end tests.** Tests share one sample database, run one at a time, create their own records with unique names, and check dashboard figures by how much they change. Rejected: a test-only reset endpoint, which would ship a way to wipe data.
- **No new dependencies** beyond spec 3.2 and the test tools listed above. If the board needs virtual lists (Risk 1), `react-window` is added then, and only then.

### Phase 0: Groundwork, the one command and three test suites

1. Create the root `package.json`, `pyproject.toml`, `.python-version` and the `frontend/` Vite + React + TypeScript app. Install everything and commit the lock files.
2. Backend: `config.py`, `main.py` with the error handlers, `api/health.py`, `serve.py`, and `prepare.py` (for now it only makes sure `data/` exists).
3. `vite.config.ts` with the host, ports, proxy, browser opening and start-up message.
4. `npm run dev`: prepare, then both servers. Ctrl+C stops both.
5. `npm test`: type check, Vitest, pytest, Playwright, stopping at the first failure.
6. One smoke test in each suite: the app renders, `/api/health` answers, and Chrome opens the home page through the proxy.

**Checkpoint:** from a fresh clone, `npm install` and then `npm run dev` opens the app. `npm test` passes with all three suites and leaves `data/` untouched.

### Phase 1: Rules, schema and clock

1. `rules.py`, test first: every rule in spec 2.8 and the edge cases in 3.8.
2. `clock.py` and the `X-Time-Zone` dependency.
3. `tables.py` with `UtcDateTime`, `db.py` with its pragmas, and Alembic with `0001_initial.py`.
4. `prepare.py` now runs the migrations.
5. `errors.py`, mapped in `main.py`.
6. `tests/conftest.py`: template database, `FixedClock`, client, factories.

**Checkpoint:** `test_rules.py`, `test_clock.py` and `test_schema.py` pass. The migrated schema matches `tables.py`.

### Phase 2: Sample data, first start and reset

1. `seed/data.py` and `seed/generate.py`: about 30 organizations, 110 contacts, 80 deals and 450 activities in the mix R36 describes, dated from `today`. Every deal's stage history matches its stage, every main contact works at the deal's organization, and every won deal's main contact is a customer.
2. `seed/load.py`, `seed/backup.py` and `seed/__main__.py`.
3. `prepare.py` loads the sample data only into a database file that didn't exist (R37).
4. `tests/volume_data.py` and a session fixture with the volume database. Each later phase adds its endpoints to `test_volume.py`.

**Checkpoint:** a fresh start creates and fills `data/accountable.db`. `npm run seed` prints a backup path, the backup opens, and the data is reloaded. `test_seed.py` passes.

### Phase 3: App shell

1. `tokens.css` and `global.css` from spec 3.5. Fontsource fonts bundled.
2. `AppShell` and `NavRail` (Mockup B's rail), the skip link, and every route with a placeholder page.
3. `api/client.ts` with its error kinds. `ServerBanner`, `ErrorBoundary`, the not-found page, and `lib/toast.ts`.
4. `lib/format.ts`.

**Checkpoint:** the rail moves between sections and marks the current one. An unknown address shows the not-found page. A dead API shows the banner. `format.test.ts` and `client.test.ts` pass. The shell passes an axe scan.

### Phase 4: Organizations, end to end

This phase sets the patterns the next two reuse: list parameters, 422s beside fields, 409 blockers, state in the address, and toasts.

1. Backend: `queries/lists.py`, `queries/organizations.py`, `services/organizations.py`, `api/organizations.py` (list, add, page, edit, delete-check, delete, options, industries).
2. Frontend: `useUrlState`, `DataTable`, `SearchBox`, `Pager`, `FormDialog`, the text, text area and combo box fields, `OrganizationForm`, `DeleteDialog`, the Organizations page, and the organization page showing details, open value, value won, and its contacts and deals. Its Add contact and Add deal buttons arrive in Phases 5 and 6.

**Checkpoint:** API tests and `organizations.spec.ts` pass. Search, sort and page survive a refresh and the back button.

### Phase 5: Contacts, end to end

1. Backend: `queries/contacts.py`, `services/contacts.py` (Concern 1 rule, delete blocked by deals, count of activities that go with it), `api/contacts.py` with counts per status and options by organization.
2. Frontend: the Contacts page with the status filter and counts, `ContactForm` with the async organization picker, `StatusChip`, and the contact page (the timeline arrives in Phase 7). Add contact on the organization page, with the organization filled in.

**Checkpoint:** API tests and `contacts.spec.ts` pass.

### Phase 6: Deals and the stage rules

This phase builds every way a stage changes on the server, including `move`, so the board in Phase 8 is only frontend work.

1. Backend: `queries/deals.py`, `queries/stage_changes.py`, `services/deals.py` and `api/deals.py`.
   - **Adding:** the close date defaults to 30 days ahead, or today at Won or Lost. The deal goes to the top of its column and records no stage change.
   - **Editing:** a stage change applies R29, records an entry and puts the deal at the top of its new column. The main contact must belong to the deal's organization.
   - **Promotion:** in all three cases in R31. The response includes `promoted_contact`.
   - **Moving:** `POST /deals/{id}/move` with `above_id` and `below_id`, with midpoints, ends of the column and renumbering.
   - **Deleting:** reports the activity count. Activities and stage history go with the deal.
2. Frontend:
   - the Deals page with its filter and `LateBadge`;
   - `DealForm`: the organization picker, a main contact picker filtered to that organization and cleared when the organization changes, a stage that fills in the probability, the probability fixed on Won and Lost, and the money field;
   - the deal page with its Stage control and the promotion toast;
   - Add deal on the organization and contact pages, with the links filled in.

**Checkpoint:** API tests, `test_move_api.py`, `deals.spec.ts` and the parts of `winning.spec.ts` that don't need the dashboard pass.

### Phase 7: Activities and timelines

1. Backend: `queries/activities.py`, `queries/timeline.py`, `services/activities.py`, `api/activities.py`, and the timeline endpoints for contacts and deals.
2. Frontend: `Timeline` (type icon, description, time, follow-up chip, deal label on a contact's page, Done checkbox, and Edit and Delete on activities only), `LogActivityPanel`, `ActivityDialog`, `FollowUpChip`, `lib/followups.ts`, and "Show older".

**Checkpoint:** `test_activities_api.py`, `test_timeline_api.py` and the timeline parts of `activities.spec.ts` pass.

### Phase 8: Pipeline board (the riskiest phase)

1. Backend: `services/pipeline.py` and `GET /pipeline` (every open deal, plus Won and Lost with a close date from 90 days ago onwards, and the figures). Add it to the volume test.
2. Frontend:
   - the board header with the open figures, Add deal and the `StageBar`;
   - `PipelineBoard`, tinted `PipelineColumn`s with their figures and Add deal buttons, and `DealCard` with initials, tooltip, late badge, and opening the deal on click or Enter;
   - optimistic moves through `lib/pipelineFigures.ts`, putting the card back with a toast if the save fails;
   - keyboard moves with plain-English announcements;
   - sideways scrolling below 1280px.
3. Load the volume data into a dev database and time dragging on the fullest column. If it isn't instant, switch columns to virtual lists (Risk 1).

**Checkpoint:** `pipeline.spec.ts` passes, including the keyboard move and the order surviving a refresh. The board is checked by eye against `docs/mockups/mockup-b.png`.

### Phase 9: Dashboard

1. Backend: `queries/dashboard.py` and `services/dashboard.py`.
   - Months are worked out in the request's time zone.
   - Revenue is grouped by close date, and deals added by `created_at`.
   - The funnel uses `rules.furthest_stage` over the deals added in the last 12 months.
   - Follow-ups come back in two ordered groups, and recent activity includes only what has already happened.
2. Frontend, laid out as in Mockup B:
   - the header with today's date in Instrument Serif;
   - the revenue panel: the lead figure, Won this month, and `RevenueBarChart`;
   - the open pipeline panel with the `StageBar`;
   - `SalesFunnel` beside `AddedWonLineChart`;
   - the 372px "Your day" panel with `FollowUpList` (badges, "Show 4 more overdue", Done) and `RecentActivity`.

**Checkpoint:** `test_dashboard_api.py`, `dashboard.spec.ts`, the rest of `winning.spec.ts` and the dashboard parts of `activities.spec.ts` pass. A screenshot sits next to `mockup-b.png` and matches its layout.

### Phase 10: Finish and prove

1. `accessibility.spec.ts` on every page and every kind of dialog. Fix every finding.
2. `speed.spec.ts` and the full `test_volume.py`. Fix anything slow.
3. `offline.spec.ts` and `console.spec.ts`.
4. Write the install and run steps in `docs/STATUS.md`.
5. Do the manual checks in section 4.5 and fix what they find.
6. Compare the result with spec 2.12 and remove anything extra.

**Checkpoint:** `npm test` passes and the manual checks are done. Every success criterion in `docs/changes/mvp/intent.md` maps to a passing test or a finished manual check (section 4.6).

---

## 3. Risks

The most serious come first.

| # | Risk | What could go wrong | How the plan handles it |
|---|---|---|---|
| 1 | **The pipeline board** (the riskiest step) | Drag and drop with optimistic figures, saved positions, keyboard moves and announcements is the hardest piece. With about 2,000 deals, an open column can hold hundreds of cards and dragging can stutter. Positions can drift if the browser and the server disagree. | All position logic lives on the server and is unit-tested in Phase 6, before any dragging exists. The browser only reorders its list. Tests cover the mouse, the keyboard, refreshes and a failed save. The volume check in Phase 8 measures the board. If it's slow, columns use `@hello-pangea/dnd`'s virtual-list mode with `react-window`. |
| 2 | **Time zones and "today"** | Off-by-one-day bugs around midnight: a deal late a day early, a follow-up in the wrong group, revenue in the wrong month. Mixing naive and aware datetimes in SQLite. | One `clock.py`, one `UtcDateTime` type, and `today` always from `X-Time-Zone`. Month boundaries are computed in the zone, then turned into UTC ranges. Tests run either side of midnight UTC in `Pacific/Auckland` and `America/Los_Angeles`. End-to-end runs in a fixed `Europe/London`. |
| 3 | **Library versions newer than most examples** | The current majors are TanStack Table 9 (its `useTable` and `tableFeatures` API replaced v8's `useReactTable`), React Router 8, Vite 8, Vitest 5, Zod 4 and TypeScript 7. React Aria's Toast is still exported as `UNSTABLE_`. Code copied from older examples won't compile, or will behave differently. | Pin exact versions in the lock files. Read the current docs before using each library. Toasts go through `lib/toast.ts` only. If TypeScript 7 doesn't work with Vite or Vitest, use the TypeScript version that `create-vite`'s React template pins. |
| 4 | **One command on three systems** | Shell syntax that fails on Windows. Node resolves `localhost` to `::1` while Uvicorn listens on `127.0.0.1` only, so the proxy fails. Ctrl+C on Windows can leave a server running. The browser that opens may not be Chrome. | Scripts contain only commands, with settings read in code. The proxy targets `127.0.0.1`. `concurrently -k` stops both servers. `tzdata` makes time zones work on Windows. `docs/STATUS.md` says to open the address in Chrome if another browser opens. This machine only tests macOS, so Linux and Windows are untested until CI arrives on Day 4. |
| 5 | **The salesperson's data** | A test or reset wipes the real database. A plain file copy of a WAL database misses recent changes. A failed reset leaves half the data. | Tests refuse the default database path. End-to-end tests use their own temp database and ports, and never reuse a running server. Reset uses SQLite's backup API, then reloads in one transaction. Migrations exist from the first release. An existing database is never refilled. |
| 6 | **Dashboard figures** | Wrong numbers that look right: revenue grouped by the wrong date, the funnel miscounting lost or mid-ladder deals, expected revenue rounding differently in the browser and on the server, so it flickers after a move. | Figures are tested against a small data set with known answers. The funnel's edge cases are unit-tested in `rules.py`. There's one rounding rule (round the total once), tested on both sides with the same values. |
| 7 | **Look and contrast** | The dashboard isn't "visually stunning", or it drifts from Mockup B. Text on tints, chart labels or chips fails AA. Recharts' default greys fail contrast. | Tokens come straight from spec 3.5, where the contrast is already measured. Chart text uses `--ink-muted`. axe scans every page. Screenshots are compared with `mockup-b.png` at Phases 8, 9 and 10. |
| 8 | **The spec's open concerns** | The owner may answer a concern differently from the proposal. | Concern 1: allowing the move instead means `services/contacts.py` clears those deals' main contact, and two tests change. Concern 2: needs no code either way. Concerns 3 and 4: only `tokens.css` and `stages.ts` change. Ask before Phase 1 if possible. |
| 9 | **Speed with a few thousand records** | Searching with `LIKE '%…%'` can't use indexes. Sorting organizations by counts needs aggregates. The timeline joins two tables. | The spec's indexes, paging capped at 100, and keyset paging for timelines. A full scan of 5,000 rows takes milliseconds in SQLite. `test_volume.py` grows each phase, so a slow query shows up when it's written, not at the end. |
| 10 | **Unreliable end-to-end tests** | Tests that depend on each other's data. A slow first Vite load breaking the one-second checks. Playwright loading the config again in each worker and picking a new database path. | One worker, unique names and checks on changes in figures. Speed is measured after a warm-up page load. The database path is set once in `process.env`. |
| 11 | **Small format surprises** | Chrome's `en-GB` short month for September is "Sept", not "Sep". When the backend is down, Vite's proxy returns a non-JSON error, not a network error. | Format tests use the browser's own output and avoid September. `client.ts` treats any non-JSON 5xx as unreachable. |
| 12 | **Building too much** | The review checks for "nothing extra". Tempting extras include undo, board filters, dark-mode hooks and export. | Phase 10 compares the app with spec 2.12. Tokens make dark mode possible later, and nothing more is done for it now. |

This is a new app, so the only existing thing it can break is the owner's data, which is Risk 5.

---

## 4. Proof

`npm test` runs four steps in order and fails if any fails: the TypeScript type check, Vitest, pytest and Playwright. Test names below describe the behaviour they prove. R numbers refer to `docs/spec.md`.

### 4.1 Backend unit tests (pytest, no database)

`backend/tests/test_rules.py`

- Each stage has its default probability: 5, 20, 40, 70, 100 and 0 (R29).
- A stage change replaces a hand-set probability with the new stage's default.
- Saving without a stage change keeps a hand-set probability.
- Won and Lost always have 100% and 0%, whatever the request says.
- Moving to Won, or to Lost, sets the close date to today.
- Moving from Won back to an open stage keeps the close date.
- An edited close date on a won deal is kept.
- A stage change records one entry with the old and new stage. Adding a deal or saving at the same stage records none.
- Winning promotes a lead and a qualified contact to customer, and leaves a customer as a customer.
- A contact's status isn't lowered when a deal leaves Won (R31).
- An open deal is late when its close date was yesterday, and is 1 day late. It isn't late when the date is today. A won or lost deal is never late (R33).
- Follow-up groups: yesterday is overdue, today is upcoming, today + 7 is upcoming, today + 8 is later, and a done follow-up is in no group (R34).
- The board window includes a close date of today − 90 and later dates, and excludes today − 91 (R21).
- Furthest stage: a new deal reaches New only. A deal added at Proposal reaches New, Qualified and Proposal. A deal lost from Negotiation reaches up to Negotiation. A deal added at Lost reaches New only. A won deal reaches all five. A deal reopened after Lost counts its furthest stage (R12).
- Positions: a drop between two cards takes the midpoint. The top takes the lowest − 1,024 and the bottom the highest + 1,024. An empty column takes 0. A gap too small to split asks for renumbering, which spaces the column 1,024 apart and keeps its order.
- Expected revenue rounds the total once, not each deal.
- The last 12 months include the current month, with boundaries in the given time zone.

`backend/tests/test_clock.py`

- `X-Time-Zone` decides today: one instant just after midnight UTC is a different date in `Pacific/Auckland` and in `America/Los_Angeles` (R35).
- A missing or unknown time zone falls back to UTC.
- `UtcDateTime` saves and loads the same instant, aware and in UTC.

### 4.2 Backend API and data tests (pytest, temporary database)

`backend/tests/test_schema.py`

- The migrations produce exactly the schema in `tables.py`.
- Foreign keys are on and the journal mode is WAL.
- The database rejects an activity with both or neither of contact and deal, an unknown stage, a value of −1, a probability of 101, and a second organization whose name differs only in capitals.

`backend/tests/test_validation.py`

- Every row of spec 2.9 is checked: an invalid value returns 422 with the exact message on the right field.
- Text is trimmed, and an empty optional field is saved as null.
- Too-long text, a value outside 0 to 100,000,000, a probability outside 0 to 100, close dates in 1999 and 2101, bad phone numbers and bad emails are all rejected.

`backend/tests/test_errors.py`

- 404, 409 and 422 responses have the shapes in spec 3.4, and a 422 never contains Pydantic's own wording.
- An unexpected exception returns the plain 500 message, and the detail is logged.

`backend/tests/test_organizations_api.py`

- Add, read, edit and delete.
- `https://` is added to a website that leaves it off.
- A duplicate name in any capitals gets "There's already an organization called …".
- Search matches name, industry and website.
- Every column sorts both ways, and the default is name A to Z.
- Paging gives the right totals, and `page_size` is capped at 100.
- Options return at most 20 matches. Industries come back distinct and sorted.
- Deleting is blocked while the organization has contacts or deals, and the blockers are named. An organization with neither can be deleted.
- An unknown id returns "This organization doesn't exist."

`backend/tests/test_contacts_api.py`

- Add, read, edit and delete.
- The status filter works, and the counts per status follow the search.
- Search matches name, email, phone, job title and organization name.
- Changing the organization of a main contact is blocked, and the message names the deals and the organization (Concern 1). Changing it otherwise is allowed.
- Deleting a main contact is blocked, and the deals are named.
- Deleting another contact also deletes their activities and reports how many.
- Options are limited to the given organization.

`backend/tests/test_deals_api.py`

- Add, read, edit and delete.
- The close date defaults to today + 30, or to today when the deal is added at Won or Lost.
- A new deal goes to the top of its column.
- A main contact from another organization is rejected with "Choose someone who works at …".
- The `show` filter works. Search matches the deal, organization and contact names. The default sort is close date, latest first.
- Changing the stage in an edit records an entry, sets the probability and moves the deal to the top of its new column.
- A deal is promoted in all three cases (edit to Won, add at Won, set a main contact on a won deal), and `promoted_contact` names the contact.
- Deleting a deal also deletes its activities and stage history, and reports the activity count.
- The table marks late deals.

`backend/tests/test_move_api.py`

- A move between two cards, to the top, to the bottom and into an empty column puts the deal in the right place.
- A move within a column records no stage change.
- A move between columns records a stage change and sets the probability.
- Repeated moves between the same two cards trigger renumbering, and the order is kept.
- A move to Won sets the close date and promotes the main contact.
- An `above_id` or `below_id` that doesn't exist, or isn't in the target stage, is rejected.

`backend/tests/test_activities_api.py`

- An activity can be logged on a contact and on a deal. Both or neither are rejected.
- A future time is accepted.
- Done is ignored without a follow-up date, and clearing the follow-up date clears Done.
- An activity can be edited and deleted. Stage changes can't be changed through any endpoint.

`backend/tests/test_timeline_api.py`

- A deal's timeline merges its activities and stage changes, newest first.
- A contact's timeline includes the activities and stage changes of deals where they're the main contact, each labelled with its deal (R26).
- Those entries follow the deal when its main contact changes.
- Pages are 50 entries, and paging with `before` neither repeats nor skips entries that share a time.

`backend/tests/test_pipeline_api.py`

- The columns come in stage order, with cards in position order.
- Won and Lost hold only deals closed from 90 days ago onwards.
- Each column has its own figures. The board's figures leave out Won and Lost (R24).

`backend/tests/test_dashboard_api.py` (a small known data set, `FixedClock`, `Europe/London`)

- Revenue won in the last 12 months, Won this month and last month, the open pipeline and expected revenue all match the hand-worked answers (R8).
- Revenue by month has 12 entries ending with the current month, grouped by close date (R9).
- Deals added and won by month are right (R10).
- The open pipeline by stage gives each stage's value, count and expected revenue (R11).
- The funnel gives the right values, counts and percentages, including a lost deal and a deal added mid-ladder (R12).
- Follow-ups are in the right groups and order (R13).
- Recent activity gives the 5 newest entries, includes stage changes and leaves out future activities (R14).

`backend/tests/test_seed.py`

- A new database is filled on first start. An existing empty database is not (R37).
- Reset writes a backup with a timestamped name and prints its path. The backup opens and holds the old data. Then the sample data is back (R38).
- A reset that fails partway leaves the old data whole.
- A reset works while another connection has the database open.
- The names and amounts are the same on every run and every day.
- The counts are close to R36.
- The data is consistent: every deal's history matches its stage, every main contact works at the deal's organization, every won deal's main contact is a customer, about 6 deals are late, about 8 follow-ups are overdue and 12 are due in the next 7 days, and some won and lost deals closed in the last 90 days.

`backend/tests/test_volume.py` (the volume data set)

- Every table call (default, searched and each sort), record page, delete-check, timeline, the pipeline and the dashboard answers in under 300 ms. The test takes the median of 5 runs after a warm-up (R39).

### 4.3 Frontend unit tests (Vitest)

- `src/lib/format.test.ts`: 9 Dec 2026, 09/12/2026 and 14:30. $12,500, never US$12,500. $1.2M on chart axes. 40%. "Today, 14:05". The local time zone is used (R5).
- `src/lib/stages.test.ts`: stage order and default probabilities match the spec.
- `src/lib/validation.test.ts`: each form's messages from spec 2.9. "$12,500" and "12500" are both read as 12500. "−5" and "12.5" are rejected.
- `src/lib/followups.test.ts`: "3 days overdue", "1 day overdue", "Today" and "Fri 12 Dec". Overdue comes oldest first, then upcoming soonest first. The first 4 and the first 3 are shown, with the right "Show … more" counts.
- `src/lib/pipelineFigures.test.ts`: a move between columns recalculates both columns and the board. Won and Lost stay out of the board's figures. A move within a column changes only the order. The new stage's probability, and today's close date for Won and Lost, show at once. The rounding matches the server on the same values.
- `src/lib/useUrlState.test.ts`: search, sort, direction, page and filter are kept in the address and read back.
- `src/api/client.test.ts`: every request sends `X-Time-Zone`. 404, 409, 422, a JSON 500, a non-JSON 5xx and a network failure each become the right error kind.
- `src/components/DataTable.test.tsx`: clicking a heading sorts ascending, then descending, and sets `aria-sort`. The pager reads "1–50 of 1,240".
- `src/components/DeleteDialog.test.tsx`: a blocked delete lists 10 blockers with "and 4 more" and offers only Close. An allowed delete gives the activity count and offers Delete and Cancel.
- `src/components/forms/DealForm.test.tsx`:
  - Choosing a stage fills in its probability, and a hand-edited probability is kept until the stage changes.
  - Won and Lost fix the probability.
  - Changing the organization clears a main contact who doesn't belong to it.
  - Opening the form from a column starts it at that stage.
  - Missing fields show their messages, and focus moves to the first invalid one.
- `src/components/forms/ContactForm.test.tsx` and `OrganizationForm.test.tsx`: messages appear beside their fields, including a server 422.
- `src/pages/errors.test.tsx`: a 404 shows "This contact doesn't exist…" with "Back to contacts". A page that throws shows "This page couldn't be shown." with "Reload page". A dead server shows the banner's wording (R6).

### 4.4 End-to-end tests (Playwright Test in installed Chrome, with its own servers and database)

Every test fails if the browser console logs an error.

- `e2e/tests/start.spec.ts`: the app opens on the dashboard, and every section shows sample data (success criterion 1).
- `e2e/tests/navigation.spec.ts`:
  - The rail marks the current section, and "Skip to content" works.
  - Search, sort, page and filter survive a refresh and the back button (R1).
  - An unknown record shows its not-found page with a link back.
  - With the API blocked, the banner appears.
- `e2e/tests/organizations.spec.ts`, `contacts.spec.ts` and `deals.spec.ts`:
  - For each table: add, search, sort, edit and delete, and each change is still there after a refresh.
  - Each record's page shows its linked records, and its Add buttons fill in the link.
  - Contacts are filtered by status, with the counts.
  - Late deals show the badge in the table.
- `e2e/tests/deleting.spec.ts`:
  - Deleting an organization with contacts and deals is blocked, and the dialog names them as links.
  - Deleting a main contact is blocked.
  - Deleting a deal gives its activity count and removes it.
- `e2e/tests/forms.spec.ts`:
  - A bad email, a negative value, a bad phone number and a missing name each show their plain message beside the field, with focus on it.
  - With Chrome set to `en-US`, date fields still read dd/mm/yyyy.
- `e2e/tests/activities.spec.ts`:
  - An activity with a follow-up can be logged on a contact and on a deal, and appears at the top of the timeline.
  - The deal's activity also appears on its main contact's timeline, labelled with the deal.
  - The follow-up appears on the dashboard, and ticking Done takes it off.
  - An activity can be edited and deleted.
- `e2e/tests/pipeline.spec.ts`:
  - Dragging a card to another column changes its stage and probability on the board and in the deals table. The board's and both columns' figures change before the save returns.
  - A card dragged within its column keeps its place after a refresh.
  - A card can be moved with the keyboard alone.
  - A deal added in a column starts at that stage, at the top.
  - Late deals show the badge.
  - Won and Lost show a deal closed 90 days ago and hide one closed 91 days ago.
  - When the save fails, the card goes back and a toast explains.
- `e2e/tests/winning.spec.ts`:
  - A deal won with the Stage control, and another won by dragging, both get today's close date.
  - Their main contacts become customers, and the toast says so.
  - The dashboard's revenue won and open pipeline change by the deal's value (success criterion 6).
- `e2e/tests/dashboard.spec.ts`:
  - Adding a $10,000 deal at Proposal raises the open pipeline by $10,000 and expected revenue by $4,000.
  - Each chart has its title and legend.
  - The follow-up badges match the lists, and "Show … more" reveals the rest.
- `e2e/tests/accessibility.spec.ts`:
  - axe (WCAG 2 A and AA rules) finds no problems on any page, or in the form, delete and activity dialogs.
  - Tab reaches every control, with a visible focus ring.
  - Dialogs hold focus and give it back when they close (R40).
- `e2e/tests/console.spec.ts`: visits every page and record page and finds no console errors.
- `e2e/tests/offline.spec.ts`: no page requests anything from outside the computer, fonts included (R42).
- `e2e/tests/speed.spec.ts`: after a warm-up, every page is ready in under a second with the sample data. Saving a form, moving a card and changing a filter each respond in under a second (success criterion 10).

### 4.5 Manual checks (Phase 10, before calling it done)

Tests are necessary, but success criterion 11 asks for more:

1. Start from a fresh clone, following `docs/STATUS.md` word for word: `npm install`, then `npm run dev`.
2. Use every section and every action the way a salesperson would, in Chrome with Playwright MCP:
   - add, edit and delete each record;
   - try each blocked delete;
   - log, edit and complete follow-ups;
   - drag and keyboard-move cards;
   - win and lose deals;
   - run `npm run seed` while the app is open, then refresh.
3. Check each screen by eye against spec 3.5, and the dashboard and pipeline against `docs/mockups/mockup-b.png`.
4. Check that the browser console is empty throughout.
5. Write down anything found, fix it, and record the walkthrough in `docs/STATUS.md`.

### 4.6 Success criteria and their proof

| Criterion in `docs/changes/mvp/intent.md` | Proved by |
|---|---|
| 1. Starts with one command and lands on the dashboard with sample data | `start.spec.ts`, `test_seed.py`, manual check 1 |
| 2. Add, search, sort, edit and delete, kept after refresh and restart. Delete rules. Reset with backup. | `organizations`, `contacts`, `deals` and `deleting` specs, the API tests, `test_seed.py` |
| 3. Contact status filter. Record pages show linked records. | `contacts.spec.ts`, record page checks in the table specs |
| 4. Dragging changes stage and probability, positions persist, figures update at once, add in column, late cards, 90 days | `pipeline.spec.ts`, `test_move_api.py`, `test_pipeline_api.py`, `pipelineFigures.test.ts` |
| 5. Timelines newest first, with stage changes and main-contact deal entries. Follow-ups on the dashboard until done. | `activities.spec.ts`, `test_timeline_api.py`, follow-up tests in `test_rules.py` and `followups.test.ts` |
| 6. Dashboard figures match the data. Winning sets the close date and promotes. | `winning.spec.ts`, `dashboard.spec.ts`, `test_dashboard_api.py`, `test_rules.py` |
| 7. Sharp, on brand, visually stunning dashboard with line, bar and pipeline visuals | Manual check 3, mockup comparisons at Phases 8 to 10, `accessibility.spec.ts` for contrast |
| 8. Invalid input gets a plain message. No raw errors or blank screens. | `forms.spec.ts`, `test_validation.py`, `test_errors.py`, form unit tests, `errors.test.tsx`, `navigation.spec.ts` |
| 9. Keyboard for everything, visible focus, AA contrast | `accessibility.spec.ts`, keyboard move in `pipeline.spec.ts` |
| 10. Under a second with sample data | `speed.spec.ts`, `test_volume.py` |
| 11. Used end to end in a real browser, no console errors | Manual checks 1 to 5, `console.spec.ts` and the console check on every test |
