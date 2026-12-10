import { screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  document.body.replaceChildren();
});

test("shows the app in the page's root element", async () => {
  document.body.innerHTML = '<div id="root"></div>';

  await import("./main");

  expect(
    await screen.findByRole("heading", { name: "Accountable" }),
  ).toBeTruthy();
});

test("says what's missing when the page has no root element", async () => {
  await expect(import("./main")).rejects.toThrow(
    "index.html needs an element with the id root.",
  );
});
