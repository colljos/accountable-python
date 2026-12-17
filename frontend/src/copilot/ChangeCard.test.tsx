import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { user } from "../test-utils";
import { ChangeCard } from "./ChangeCard";
import type { Proposal } from "./queries";

const BUTTONS = [
  "Add organization",
  "Add contact",
  "Add deal",
  "Save changes",
  "Move deal",
  "Add activity",
  "Add product",
  "Archive product",
  "Restore product",
  "Add draft quote",
  "Add draft invoice",
];

function proposal(button: string, more: Partial<Proposal> = {}): Proposal {
  return { call_id: "c1", button, text: `Do ${button}`, details: [], call: { name: "x", arguments: {} }, ...more };
}

describe("the change card", () => {
  it.each(BUTTONS)("says what it would do and has a button named %s, and Cancel", (button) => {
    render(
      <ul>
        <ChangeCard proposal={proposal(button)} waiting onAnswer={vi.fn()} />
      </ul>,
    );
    expect(screen.getByText("Needs your OK")).toBeTruthy();
    expect(screen.getByText(`Do ${button}`)).toBeTruthy();
    expect(screen.getByRole("button", { name: button })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
  });

  it("shows each value beside its name", () => {
    const details = [{ label: "value", value: "$1,234" }];
    render(
      <ul>
        <ChangeCard proposal={proposal("Save changes", { details })} waiting onAnswer={vi.fn()} />
      </ul>,
    );
    expect(screen.getByText("$1,234").className).toContain("font-mono");
  });

  it("answers yes on the named button and no on Cancel", async () => {
    const onAnswer = vi.fn();
    const { unmount } = render(
      <ul>
        <ChangeCard proposal={proposal("Move deal")} waiting onAnswer={onAnswer} />
      </ul>,
    );
    await user().click(screen.getByRole("button", { name: "Cancel" }));
    expect(onAnswer).toHaveBeenCalledWith(false);
    unmount();
    const again = vi.fn();
    render(
      <ul>
        <ChangeCard proposal={proposal("Move deal")} waiting onAnswer={again} />
      </ul>,
    );
    await user().click(screen.getByRole("button", { name: "Move deal" }));
    expect(again).toHaveBeenCalledWith(true);
  });

  it("answers once however many times it's pressed", async () => {
    const onAnswer = vi.fn();
    render(
      <ul>
        <ChangeCard proposal={proposal("Move deal")} waiting onAnswer={onAnswer} />
      </ul>,
    );
    const button = screen.getByRole("button", { name: "Move deal" });
    await user().dblClick(button);
    await user().click(button);
    expect(onAnswer).toHaveBeenCalledTimes(1);
  });

  it("has no buttons once answered", () => {
    render(
      <ul>
        <ChangeCard proposal={proposal("Move deal")} waiting={false} onAnswer={vi.fn()} />
      </ul>,
    );
    expect(screen.queryByRole("button")).toBeNull();
  });
});
