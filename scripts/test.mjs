// npm test: the unit tests with their coverage, then the end-to-end tests.

import { runSteps } from "./run-steps.mjs";
import { endToEndTests, unitTests } from "./steps.mjs";

runSteps([...unitTests, ...endToEndTests]);
