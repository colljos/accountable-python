import { useRef } from "react";

import type { Proposal } from "./queries";

type Props = {
  proposal: Proposal;
  /** Still waiting for the teammate. Once answered, the buttons go. */
  waiting: boolean;
  onAnswer: (approved: boolean) => void;
};

/** What the Copilot would do, in plain words, and the buttons that decide it. Nothing changes until the named one is pressed (Z13). */
export function ChangeCard({ proposal, waiting, onAnswer }: Props) {
  const answered = useRef(false);

  function answer(approved: boolean) {
    // The card only redraws after a press, which a quick second one can beat (Z14).
    if (answered.current) return;
    answered.current = true;
    onAnswer(approved);
  }

  return (
    <li className="rounded-card bg-page p-3">
      <p className="text-[13px] leading-[18px] text-muted">Needs your OK</p>
      <p className="mt-1 break-words">{proposal.text}</p>
      {proposal.details.length > 0 && (
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[13px] leading-[18px]">
          {proposal.details.map(({ label, value }) => (
            <div key={label} className="contents">
              <dt className="text-muted">{label}</dt>
              <dd className="font-mono break-all">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {waiting && (
        <div className="mt-3 flex gap-2">
          <button type="button" className="btn btn-primary" onClick={() => answer(true)}>
            {proposal.button}
          </button>
          <button type="button" className="btn btn-secondary bg-panel" onClick={() => answer(false)}>
            Cancel
          </button>
        </div>
      )}
    </li>
  );
}
