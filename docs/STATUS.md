No code has been written yet.

## Done so far

- 2026-12-09: Refined `docs/intent.md` through an interview with the owner. It now covers required links between records, delete rules, stage probabilities, how Won and Lost appear on the board, close dates, timelines, sample data, display formats, prerequisites, supported browsers, data volume, reset backups, and three more success criteria: clear form errors, keyboard use and contrast, and responses under a second.
- 2026-12-09: Wrote `docs/spec.md` with the MVP's requirements and design, including the data model, API, libraries, brand tokens and tests. Four concerns at its top need the owner's answers.
- 2026-12-09: Made three mockups of the dashboard and pipeline in `docs/mockups/`: A "Clear desk" (light sidebar, airy grid), B "Midnight rail" (dark icon rail, revenue first, a "Your day" panel, stage-tinted columns) and C "Top bar" (floating top navigation, headline strip, follow-ups by day, compact cards with a keyboard-move hint). Each has an HTML file and a Playwright screenshot beside it, built from the same sample data in `docs/mockups/shared/`. The owner chooses one next.
- 2026-12-09: The owner chose Mockup B, "Midnight rail", for its icon rail and its Sales funnel chart. `docs/spec.md` now records the choice and describes its navigation rail, dashboard layout, stage bar, tinted pipeline columns and cards. Secondary text is darkened to `#3F5F69` so it passes AA contrast on every column tint.
- 2026-12-09: Wrote `docs/plan.md`: the files that change, eleven phases of work (groundwork to a final manual walkthrough), twelve risks with how each is handled, and the proof: every unit and end-to-end test, mapped to the success criteria. It assumes the proposed answers to the spec's four open concerns.
