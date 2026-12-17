import { Check, CircleAlert, Ellipsis } from "lucide-react";

import type { Item } from "./conversation";

type StepItem = Extract<Item, { kind: "step" }>;

const STATE_WORDS = { working: "Working", done: "Done", failed: "Failed", "not-made": "Not made" } as const;

function Mark({ state }: { state: StepItem["state"] }) {
  // No state is shown by color alone: each has its own icon (Z7).
  if (state === "done") return <Check size={16} aria-hidden="true" className="mt-0.5 flex-none text-sea-green-text" />;
  if (state === "working") return <Ellipsis size={16} aria-hidden="true" className="mt-0.5 flex-none text-muted" />;
  return <CircleAlert size={16} aria-hidden="true" className="mt-0.5 flex-none text-raspberry-text" />;
}

/** One call the Copilot made, or one it didn't: a tick, a few words, and the call under them (Z7). */
export function Step({ step }: { step: StepItem }) {
  return (
    <li className="flex gap-2 px-1 py-1">
      <Mark state={step.state} />
      <div className="min-w-0">
        <p className="break-words">
          {step.label === undefined ? (
            <span className="sr-only">{STATE_WORDS[step.state]}: </span>
          ) : (
            <span className="font-semibold">{step.label}: </span>
          )}
          {step.text}
        </p>
        {step.call !== undefined && <p className="font-mono text-xs break-all text-muted">{step.call}</p>}
        {step.message !== undefined && <p className="break-words text-muted">{step.message}</p>}
      </div>
    </li>
  );
}
