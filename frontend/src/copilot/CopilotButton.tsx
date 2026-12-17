import { Sparkles } from "lucide-react";

import { toggle, useCopilot } from "./conversation";

/** The id the panel gives focus back to when it closes (Z3). */
export const COPILOT_BUTTON = "copilot-button";

/** The top bar's Copilot button: a 36px square that shows as pressed while the panel is open (Z1). */
export function CopilotButton() {
  const { open } = useCopilot();
  return (
    <button
      id={COPILOT_BUTTON}
      type="button"
      aria-label="Copilot"
      title="Copilot"
      aria-pressed={open}
      onClick={toggle}
      className={`inline-flex size-9 flex-none items-center justify-center rounded-control ${
        open ? "bg-sea-green text-midnight" : "bg-page hover:bg-line"
      }`}
    >
      <Sparkles size={17} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}
