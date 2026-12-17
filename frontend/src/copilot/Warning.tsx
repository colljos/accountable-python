import { CircleAlert } from "lucide-react";

import type { WarningKind } from "./queries";

type Props = {
  problem: WarningKind | "check_failed";
  text: string;
  onNewConversation: () => void;
  onTryAgain: () => void;
};

/** The button a warning offers, where Z27 gives one. */
function actionFor(problem: Props["problem"]) {
  if (problem === "too_long") return { label: "New conversation", run: "new" } as const;
  if (problem === "limit_reached" || problem === "unreachable" || problem === "check_failed") {
    return { label: "Try again", run: "again" } as const;
  }
  return null;
}

/** A notice above the text box for a problem with the key, the model or OpenRouter, announced as it appears (Z26). */
export function Warning({ problem, text, onNewConversation, onTryAgain }: Props) {
  const action = actionFor(problem);
  return (
    <div role="alert" className="flex items-start gap-2 rounded-card bg-raised p-3">
      <CircleAlert size={16} aria-hidden="true" className="mt-0.5 flex-none text-raspberry-text" />
      <p className="min-w-0 flex-1 break-words">{text}</p>
      {action && (
        <button
          type="button"
          className="btn btn-secondary flex-none"
          onClick={action.run === "new" ? onNewConversation : onTryAgain}
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
