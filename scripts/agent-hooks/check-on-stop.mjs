// Claude Code's Stop hook: runs npm run check:quick when Claude finishes a turn and, if it
// fails, sends the output back for Claude to fix. It blocks once per turn: when Claude is
// already carrying on because of a Stop hook, it lets Claude stop, so it can't loop.

import { spawnSync } from "node:child_process";
import { text } from "node:stream/consumers";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

// Claude Code moves longer hook feedback into a file that Claude isn't asked to read.
const FEEDBACK_LIMIT = 9_000;

const { stop_hook_active: alreadyBlocked } = JSON.parse(
  await text(process.stdin),
);

if (!alreadyBlocked) {
  const check = runQuickCheck();
  if (!check.passed) {
    process.stderr.write(feedback(check.output));
    process.exitCode = 2;
  }
}

function runQuickCheck() {
  // 2>&1 keeps each tool's errors next to its other output; it works in sh and cmd alike.
  const run = spawnSync("npm run --silent check:quick 2>&1", {
    cwd: ROOT,
    shell: true,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  return {
    passed: run.status === 0,
    output: run.error ? run.error.message : run.stdout,
  };
}

// Keeps the end, where the summary lists every step that failed.
function feedback(output) {
  const shown =
    output.length > FEEDBACK_LIMIT
      ? `[The start is cut. Run npm run check:quick to see it all.]\n…${output.slice(-FEEDBACK_LIMIT)}`
      : output;
  return `npm run check:quick failed. Fix what it found, then finish.\n\n${shown}`;
}
