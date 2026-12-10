// The steps behind npm test and npm run check, and the command each one runs.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = fileURLToPath(new URL("..", import.meta.url));

const UV_MISSING =
  "uv isn't installed. See https://docs.astral.sh/uv/getting-started/installation/";
const GITLEAKS_MISSING = [
  "gitleaks isn't installed.",
  "  Mac: brew install gitleaks",
  "  Windows: winget install -e --id Gitleaks.Gitleaks",
  "  Linux and others: https://github.com/gitleaks/gitleaks#installing",
].join("\n");

// Runs a package's command file with this Node, rather than through node_modules/.bin,
// whose wrappers on Windows need a shell.
function nodeTool(pkg, command, args) {
  const manifest = path.join(ROOT, "node_modules", pkg, "package.json");
  if (!existsSync(manifest)) {
    throw new Error(`${pkg} isn't installed. Run npm install first.`);
  }
  const { bin } = JSON.parse(readFileSync(manifest, "utf8"));
  const file = typeof bin === "string" ? bin : bin[command];
  return {
    command: process.execPath,
    args: [path.join(path.dirname(manifest), file), ...args],
  };
}

// --locked fails when uv.lock no longer matches pyproject.toml.
function uvTool(...args) {
  return {
    command: "uv",
    args: ["run", "--locked", ...args],
    missing: UV_MISSING,
  };
}

function gitleaks(...args) {
  const options = [
    "--config",
    ".gitleaks.toml",
    "--redact",
    "--no-banner",
    "--verbose",
  ];
  return {
    command: "gitleaks",
    args: [...args, ...options],
    missing: GITLEAKS_MISSING,
  };
}

export const codeChecks = [
  { name: "Prettier", ...nodeTool("prettier", "prettier", ["--check", "."]) },
  {
    name: "ESLint",
    ...nodeTool("eslint", "eslint", ["--max-warnings=0", "."]),
  },
  { name: "Ruff format", ...uvTool("ruff", "format", "--check") },
  { name: "Ruff check", ...uvTool("ruff", "check") },
  {
    name: "Frontend types (tsc)",
    ...nodeTool("typescript", "tsc", ["--noEmit", "-p", "frontend"]),
  },
  {
    name: "End-to-end test types (tsc)",
    ...nodeTool("typescript", "tsc", ["--noEmit", "-p", "e2e"]),
  },
  {
    name: "Backend types (ty)",
    ...uvTool("ty", "check", "--error-on-warning"),
  },
  { name: "Secrets in git history (gitleaks)", ...gitleaks("git") },
  { name: "Secrets in files (gitleaks)", ...gitleaks("dir", ".") },
];

// Each fails below 80% coverage: the thresholds are in frontend/vite.config.ts and pyproject.toml.
export const unitTests = [
  {
    name: "Frontend unit tests (Vitest)",
    ...nodeTool("vitest", "vitest", [
      "run",
      "--root",
      "frontend",
      "--coverage",
    ]),
  },
  { name: "Backend unit tests (pytest)", ...uvTool("pytest", "--cov") },
];

export const endToEndTests = [
  {
    name: "End-to-end tests (Playwright)",
    ...nodeTool("@playwright/test", "playwright", [
      "test",
      "--config",
      "e2e/playwright.config.ts",
    ]),
  },
];
