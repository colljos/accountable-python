# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today, and it's the authority on what Accountable does and how it's built.

- `docs/STANDARDS.md`: how code is written in this repo. Follow it in every change
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

## Checks

Run `npm run check` before you finish a change, and fix whatever it finds until it passes. It runs Prettier, ESLint, ruff, tsc, ty, gitleaks and every test with its coverage, and lists what failed at the end. Never weaken a rule, a threshold or a test to make it pass: if a rule doesn't suit, ask the owner.

- `npm run check:quick`: the same, without the end-to-end tests, for while you work
- `npm run format`: fixes the formatting

A pre-commit hook formats the staged files and runs the linters, the type checkers and gitleaks. Don't skip it with `--no-verify`: fix what it finds.

## Changes

Each change has its own folder, `docs/changes/<branch name>/`, named after its git branch. The folder holds the change's `intent.md` and `plan.md`.

Read only the current change's folder: the one named after the current git branch. If the current branch has no folder, there's no change in progress. The other folders are records of past changes, so don't read them.

Update `docs/STATUS.md` when you finish a piece of work
