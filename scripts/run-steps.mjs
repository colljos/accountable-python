// Runs each step in turn and carries on after a failure, so one run shows every problem.
// Then lists what passed and failed, and exits with 1 if anything failed.

import { spawnSync } from "node:child_process";

import { ROOT } from "./steps.mjs";

export function runSteps(steps) {
  const results = steps.map(runStep);
  printSummary(results);
  process.exitCode = results.every((result) => result.passed) ? 0 : 1;
}

function runStep(step) {
  console.log(`\n▶ ${step.name}\n`);
  const started = performance.now();
  const run = spawnSync(step.command, step.args, {
    cwd: ROOT,
    stdio: "inherit",
  });
  if (run.error) {
    console.error(
      run.error.code === "ENOENT" && step.missing
        ? step.missing
        : run.error.message,
    );
  }
  return {
    name: step.name,
    passed: run.status === 0,
    seconds: (performance.now() - started) / 1000,
  };
}

function printSummary(results) {
  console.log("\nSummary\n");
  for (const { name, passed, seconds } of results) {
    console.log(
      `  ${passed ? "✓ passed" : "✗ FAILED"}  ${name} (${seconds.toFixed(1)}s)`,
    );
  }
  const failed = results.filter((result) => !result.passed).length;
  console.log(
    failed === 0
      ? "\nEverything passed."
      : `\n${failed} of ${results.length} failed.`,
  );
}
