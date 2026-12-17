import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { user } from "../test-utils";
import { CopilotButton } from "./CopilotButton";
import { close } from "./conversation";

afterEach(close);

describe("the Copilot button", () => {
  it("is labeled Copilot, with the same word as its tooltip, and starts unpressed", () => {
    render(<CopilotButton />);
    const button = screen.getByRole("button", { name: "Copilot" });
    expect(button.getAttribute("title")).toBe("Copilot");
    expect(button.getAttribute("aria-pressed")).toBe("false");
  });

  it("shows as pressed while the panel is open, and opens and closes it", async () => {
    render(<CopilotButton />);
    const button = screen.getByRole("button", { name: "Copilot" });
    await user().click(button);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(button.className).toContain("bg-sea-green");
    await user().click(button);
    expect(button.getAttribute("aria-pressed")).toBe("false");
  });
});
