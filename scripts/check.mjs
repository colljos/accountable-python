// npm run check: formatting, linting, types and secrets, then every test.
// npm run check:quick runs the same without the end-to-end tests.

import { runSteps } from "./run-steps.mjs";
import { codeChecks, endToEndTests, unitTests } from "./steps.mjs";

const quick = process.argv.includes("--quick");

runSteps([...codeChecks, ...unitTests, ...(quick ? [] : endToEndTests)]);
