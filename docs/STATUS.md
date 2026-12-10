The app isn't built yet. What exists is a skeleton for the checks to run on: a FastAPI backend with `GET /api/health`, a React page with the app's name and a "Skip to content" link, and an end-to-end test that starts both and opens the page.

## Running the checks

Install Node.js 24 or later, uv, Google Chrome and gitleaks (`brew install gitleaks` on a Mac, `winget install -e --id Gitleaks.Gitleaks` on Windows). Then, from the repo's folder:

```
npm install
npm run check
```

`uv` installs Python 3.12 and the backend's packages itself the first time a check needs them. `npm install` also installs the git pre-commit hook.

## Done so far

- 2026-12-09: Refined `docs/intent.md` through an interview with the owner. It now covers required links between records, delete rules, stage probabilities, how Won and Lost appear on the board, close dates, timelines, sample data, display formats, prerequisites, supported browsers, data volume, reset backups, and three more success criteria: clear form errors, keyboard use and contrast, and responses under a second.
- 2026-12-09: Wrote `docs/spec.md` with the MVP's requirements and design, including the data model, API, libraries, brand tokens and tests. Four concerns at its top need the owner's answers.
- 2026-12-09: Made three mockups of the dashboard and pipeline in `docs/mockups/`: A "Clear desk" (light sidebar, airy grid), B "Midnight rail" (dark icon rail, revenue first, a "Your day" panel, stage-tinted columns) and C "Top bar" (floating top navigation, headline strip, follow-ups by day, compact cards with a keyboard-move hint). Each has an HTML file and a Playwright screenshot beside it, built from the same sample data in `docs/mockups/shared/`. The owner chooses one next.
- 2026-12-09: The owner chose Mockup B, "Midnight rail", for its icon rail and its Sales funnel chart. `docs/spec.md` now records the choice and describes its navigation rail, dashboard layout, stage bar, tinted pipeline columns and cards. Secondary text is darkened to `#3F5F69` so it passes AA contrast on every column tint.
- 2026-12-09: Wrote `docs/plan.md`: the files that change, eleven phases of work (groundwork to a final manual walkthrough), twelve risks with how each is handled, and the proof: every unit and end-to-end test, mapped to the success criteria. It assumes the proposed answers to the spec's four open concerns.
- 2026-12-10: Reorganized the docs for future changes. `intent.md` and `plan.md` moved to `docs/changes/mvp/`, and each later change gets its own `docs/changes/<branch name>/` folder. `docs/spec.md` now describes the whole product and is the authority: it opens with the problem statement, folds in the design decisions it used to list at the top, and keeps the four unanswered concerns as open questions in section 4. Section and R numbers are unchanged, so the plan's references still hold. `AGENTS.md` says to read the spec first and only the current change's folder. Added `docs/REVIEW.md`, with a pass that flags code the spec doesn't describe.
- 2026-12-10: `AGENTS.md` now points to `docs/STANDARDS.md`, the owner's coding standards, to follow in every change, and `docs/REVIEW.md` has a pass that checks each change against it.
- 2026-12-10: Added `npm run check`, `npm run check:quick` and `npm run format`, described in section 3.7 of the spec, and told agents in `AGENTS.md` to run `npm run check`. The app wasn't built yet, so the owner chose to add the checks first, on a skeleton that follows the spec's layout: root `package.json` with `frontend/` as a workspace, `pyproject.toml` and `uv.lock`, `backend/accountable/main.py` with the health route, `frontend/` with Vite and React, and `e2e/` with Playwright on the installed Chrome and its own ports (5273 and 8273). The steps live in `scripts/steps.mjs`, and `scripts/run-steps.mjs` runs them all and lists what failed. Each check was shown to catch a planted problem: a function of complexity 16 in TypeScript and Python, a conditional hook, an image without `alt`, an `any`, a type error in each language, bad formatting in each language, coverage under 80% on each side, and a fake key in a new file. The same key in `.env` passes, and in `frontend/.env` it fails. ESLint stays on 9 because `eslint-plugin-jsx-a11y` doesn't support ESLint 10 yet. TypeScript stays on 6.0 because `typescript-eslint` doesn't support 7 yet. Starlette's test client uses `httpx2`, which replaces `httpx` there. The page declares no favicon for now, since a missing one logged a 404 in the console.
- 2026-12-10: Added three hooks, described in section 3.7 of the spec. A lefthook pre-commit hook, in `lefthook.yml` and installed by `npm install`, formats the staged files with Prettier and ruff and stages the result. Then it runs ESLint, `ruff check`, `tsc`, `ty` and gitleaks, in under a second, without the tests. `package.json` runs `lefthook install` from a `prepare` script too, since npm is moving towards not running packages' own install scripts. Two Claude Code hooks are in `.claude/settings.json`, with their scripts in `scripts/agent-hooks/`. A Stop hook runs `npm run check:quick` when Claude finishes a turn and sends a failure back to fix. It blocks once and then lets Claude stop, so it can't loop. A PreToolUse hook refuses any change to `.env` and its variants, apart from `.env.example`, through the Edit and Write tools or a shell command that names the file. Each was tested:
  - Real commits on a throwaway branch were formatted and staged. They were refused for an ESLint error, a ruff error, a type error in each language and a fake token. Failing unit tests didn't stop a commit, and a partly staged file had only its staged part formatted and committed.
  - The Stop hook's script blocked on a planted failure and let Claude stop once it had already blocked. It cut 93,000 characters of output to the last 9,000, keeping the summary.
  - In a live session, the PreToolUse hook refused a Write and a shell append to a scratch `.env` and allowed `.env.example`.
  - The shell check matches words, so it also refuses harmless commands whose text includes the name, such as `test -e .env` or a message that mentions it.
- 2026-12-10: Added `.github/workflows/ci.yml`, described in section 3.7 of the spec. On every push to any branch, its one job, `check`, does the following:
  - installs gitleaks 8.30.1 from its release, checking the download against the published checksums;
  - scans every commit on every branch and every file, so a leaked secret fails the run straight away;
  - installs Node 26 and the latest uv, with `astral-sh/setup-uv@v10.4.2`, since that action has no major version tags;
  - runs `npm ci` and `npm run check` with the runner's own Google Chrome;
  - uploads the Playwright report when the run fails.

  It uses no secrets, and installs gitleaks itself because `gitleaks-action` needs a licence key in an organization's repos. It hasn't run on GitHub yet. These tests stood in:
  - actionlint, with shellcheck, found no problems.
  - The workflow's own gitleaks steps, run in an amd64 `ubuntu:24.04` container, installed gitleaks and passed on a fresh clone of every branch. They failed on a fake token in a file, and on one committed and then deleted, which only the history scan finds.
  - In a fresh clone of the change, `npm ci` and `npm run check` passed with `CI=true` and wrote `playwright-report/`. That was on the Mac, since Google Chrome has no Linux build for ARM.
