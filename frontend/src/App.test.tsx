import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { App } from "./App";

test("names the app in the page's heading", () => {
  render(<App />);

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "Accountable",
  );
});

test("leads with a link that skips to the content", () => {
  render(<App />);

  const [firstLink] = screen.getAllByRole("link");
  expect(firstLink?.textContent).toBe("Skip to content");
  expect(firstLink?.getAttribute("href")).toBe(
    `#${screen.getByRole("main").id}`,
  );
});
