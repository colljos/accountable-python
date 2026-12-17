import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { user } from "../test-utils";
import type { WarningKind } from "./queries";
import { Warning } from "./Warning";

const CASES: [WarningKind | "check_failed", string, string | null][] = [
  ["no_key", "Copilot needs an OpenRouter key. Set OPENROUTER_API_KEY, then restart Accountable.", null],
  ["bad_key", "OpenRouter didn't accept the key. Check OPENROUTER_API_KEY, then restart Accountable.", null],
  [
    "bad_model",
    'OpenRouter can\'t use the model "x/y". Check OPENROUTER_MODEL, or remove it to use openrouter/free.',
    null,
  ],
  ["too_long", "This conversation is too long for the model. Start a new conversation.", "New conversation"],
  [
    "limit_reached",
    "OpenRouter's limit for this key has been reached. Try again later, or check the key's credit.",
    "Try again",
  ],
  ["unreachable", "Couldn't reach OpenRouter. Try again.", "Try again"],
  ["check_failed", "Couldn't check Copilot. Try again.", "Try again"],
];

describe("the warning notice", () => {
  it.each(CASES)(
    "for %s shows its words, announced as an alert, with its button if it has one",
    (problem, text, button) => {
      render(<Warning problem={problem} text={text} onNewConversation={vi.fn()} onTryAgain={vi.fn()} />);
      expect(screen.getByRole("alert").textContent).toContain(text);
      if (button === null) expect(screen.queryByRole("button")).toBeNull();
      else expect(screen.getByRole("button", { name: button })).toBeTruthy();
    },
  );

  it("starts a new conversation from Too long, and tries again from the others", async () => {
    const onNewConversation = vi.fn();
    const onTryAgain = vi.fn();
    const { unmount } = render(
      <Warning problem="too_long" text="x" onNewConversation={onNewConversation} onTryAgain={onTryAgain} />,
    );
    await user().click(screen.getByRole("button", { name: "New conversation" }));
    expect([onNewConversation.mock.calls.length, onTryAgain.mock.calls.length]).toEqual([1, 0]);
    unmount();
    render(<Warning problem="limit_reached" text="x" onNewConversation={onNewConversation} onTryAgain={onTryAgain} />);
    await user().click(screen.getByRole("button", { name: "Try again" }));
    expect([onNewConversation.mock.calls.length, onTryAgain.mock.calls.length]).toEqual([1, 1]);
  });
});
