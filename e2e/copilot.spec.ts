import type { APIRequestContext, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { addContact, addDeal, addOrganization, chooseTeammate, emptyDatabase, isoDay } from "./helpers";

test.beforeEach(emptyDatabase);

const panel = (page: Page) => page.getByRole("complementary", { name: "Copilot" });
const box = (page: Page) => page.getByRole("textbox", { name: "Message to Copilot" });

async function openCopilot(page: Page) {
  await page.getByRole("banner").getByRole("button", { name: "Copilot" }).click();
  await expect(panel(page)).toBeVisible();
  await expect(box(page)).toBeFocused();
}

async function ask(page: Page, text: string) {
  await box(page).fill(text);
  await box(page).press("Enter");
}

async function aDeal(request: APIRequestContext, name = "Harbour renewal", fields: object = {}) {
  const organization = await addOrganization(request, "Harbour Retail");
  const contact = await addContact(request, "Sam Carter", organization.id);
  return addDeal(request, name, {
    organization_id: organization.id,
    main_contact_id: contact.id,
    stage: "proposal",
    ...fields,
  });
}

async function stageOf(request: APIRequestContext, id: number) {
  return (await (await request.get(`/api/deals/${id}`)).json()).stage;
}

test("the button opens the panel beside the page, which stays usable, and it stays open between pages but not after a reload", async ({
  page,
  request,
}) => {
  await aDeal(request);
  await page.goto("/deals");
  await openCopilot(page);
  await expect(page.getByRole("banner").getByRole("button", { name: "Copilot" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const table = page.getByRole("table");
  await expect(table.getByText("Harbour renewal")).toBeVisible();
  await page.getByRole("combobox").fill("Harbour");
  await expect(page.getByRole("combobox")).toHaveValue("Harbour");

  await page.getByRole("link", { name: "Pipeline" }).click();
  await expect(page).toHaveURL(/\/pipeline$/);
  await expect(panel(page)).toBeVisible();

  await page.reload();
  await expect(panel(page)).toHaveCount(0);
});

test("Escape and Close put focus back on the button", async ({ page }) => {
  await page.goto("/deals");
  await openCopilot(page);
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole("banner").getByRole("button", { name: "Copilot" })).toBeFocused();
  await openCopilot(page);
  await panel(page).getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("banner").getByRole("button", { name: "Copilot" })).toBeFocused();
});

test("a question about late deals shows its ticked step and an answer that matches the Deals table", async ({
  page,
  request,
  modelProvider,
}) => {
  await aDeal(request, "Late renewal", { close_date: isoDay(-5) });
  await modelProvider.play("late_deals", { late_answer: "One deal is late: Late renewal." });
  await page.goto("/deals");
  await openCopilot(page);
  await ask(page, "Which deals are late?");
  const step = panel(page).getByRole("listitem").filter({ hasText: "Reading the deals" });
  await expect(step.getByText("Done:")).toBeAttached();
  await expect(step.getByText("GET /api/deals")).toBeVisible();
  await expect(panel(page).getByText("One deal is late: Late renewal.")).toBeVisible();
  await expect(page.getByRole("table").getByText("Late renewal")).toBeVisible();
});

test("moving a deal waits for its card, makes the change as the teammate once approved, and the pipeline shows it", async ({
  page,
  request,
  modelProvider,
}) => {
  const deal = await aDeal(request);
  await modelProvider.play("move_deal", { deal_id: deal.id, stage: "negotiation" });
  await page.goto("/pipeline");
  await openCopilot(page);
  await ask(page, "Move Harbour renewal to negotiation");
  await expect(panel(page).getByText("Move Harbour renewal from Proposal to Negotiation")).toBeVisible();
  expect(await stageOf(request, deal.id)).toBe("proposal");
  await expect(page.getByTestId("column-proposal").getByText("Harbour renewal")).toBeVisible();

  await panel(page).getByRole("button", { name: "Move deal" }).click();
  await expect(panel(page).getByText("Done. The deal is in its new stage.")).toBeVisible();
  await expect(page.getByTestId("column-negotiation").getByText("Harbour renewal")).toBeVisible();
  expect(await stageOf(request, deal.id)).toBe("negotiation");
  const timeline = await (await request.get(`/api/deals/${deal.id}/timeline`)).json();
  expect(timeline.entries[0]).toMatchObject({ kind: "stage_change", created_by: { name: "Alex Rivera" } });
});

test("Cancel leaves the deal where it was and the card becomes a Cancelled line", async ({
  page,
  request,
  modelProvider,
}) => {
  const deal = await aDeal(request);
  await modelProvider.play("move_deal_cancelled", { deal_id: deal.id, stage: "negotiation" });
  await page.goto("/pipeline");
  await openCopilot(page);
  await ask(page, "Move it");
  await panel(page).getByRole("button", { name: "Cancel" }).click();
  await expect(panel(page).getByText("Cancelled: Move deal")).toBeVisible();
  await expect(panel(page).getByText("Okay, I left the deal where it was.")).toBeVisible();
  expect(await stageOf(request, deal.id)).toBe("proposal");
});

for (const [tool, reason] of [
  ["mark_bill_paid", "never marks a bill paid or unpaid"],
  ["bulk_move_deals_to_lost", "one record at a time"],
]) {
  test(`${tool} is refused in the panel with its reason, and nothing changes`, async ({
    page,
    request,
    modelProvider,
  }) => {
    const deal = await aDeal(request);
    await modelProvider.play("refused_tool", { tool, deal_id: deal.id });
    await page.goto("/deals");
    await openCopilot(page);
    await ask(page, "Do it");
    await expect(panel(page).getByText(reason, { exact: false })).toBeVisible();
    await expect(panel(page).getByText("Not allowed:")).toBeVisible();
    expect(await stageOf(request, deal.id)).toBe("proposal");
  });
}

for (const [scenario, words, button] of [
  ["bad_key", "OpenRouter didn't accept the key. Check OPENROUTER_API_KEY, then restart Accountable.", null],
  [
    "no_such_model",
    'OpenRouter can\'t use the model "test/model". Check OPENROUTER_MODEL, or remove it to use openrouter/free.',
    null,
  ],
  ["too_long", "This conversation is too long for the model. Start a new conversation.", "New conversation"],
  [
    "no_credit",
    "OpenRouter's limit for this key has been reached. Try again later, or check the key's credit.",
    "Try again",
  ],
] as const) {
  test(`${scenario} shows its warning and keeps the conversation`, async ({ page, modelProvider }) => {
    await modelProvider.play(scenario);
    await page.goto("/");
    await openCopilot(page);
    await ask(page, "Hello there");
    const alert = panel(page).getByRole("alert");
    await expect(alert).toContainText(words);
    await expect(panel(page).getByText("Hello there")).toBeVisible();
    if (button) await expect(alert.getByRole("button", { name: button })).toBeVisible();
  });
}

test("with no key, the warning shows as the panel opens", async ({ page }) => {
  await page.route("**/api/copilot", (route) =>
    route.fulfill({ json: { ready: false, model: "openrouter/free", problem: "no_key" } }),
  );
  await page.goto("/");
  await openCopilot(page);
  await expect(panel(page).getByRole("alert")).toContainText(
    "Copilot needs an OpenRouter key. Set OPENROUTER_API_KEY, then restart Accountable.",
  );
});

test("a reply with markup shows as text", async ({ page, modelProvider }) => {
  await modelProvider.play("markup");
  await page.goto("/");
  await openCopilot(page);
  await ask(page, "Hi");
  await expect(panel(page).getByText("<img src=x onerror=alert(1)> <b>bold</b> & more")).toBeVisible();
  await expect(panel(page).locator("img, b")).toHaveCount(0);
});

test("signing out and in again finds no conversation", async ({ page, modelProvider }) => {
  await modelProvider.play("markup");
  await page.goto("/");
  await openCopilot(page);
  await ask(page, "Remember me");
  await expect(panel(page).getByText("Remember me")).toBeVisible();

  await page.getByRole("button", { name: /^Menu for / }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await chooseTeammate(page, "Alex Rivera");
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
  await openCopilot(page);
  await expect(panel(page).getByText("Remember me")).toHaveCount(0);
});

test("the panel and its controls are reachable by keyboard, in dark mode too", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await page.getByRole("banner").getByRole("button", { name: "Copilot" }).focus();
  await page.keyboard.press("Enter");
  await expect(box(page)).toBeFocused();
  // Backwards from the text box: the three examples, then Close, then New conversation.
  const reached: string[] = [];
  for (let press = 0; press < 5; press += 1) {
    await page.keyboard.press("Shift+Tab");
    reached.push(
      await page.evaluate(
        () => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent?.trim() ?? "",
      ),
    );
  }
  expect(reached).toContain("New conversation");
  expect(reached).toContain("Close");
});
