import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderApp, startSignedIn, user } from "../test-utils";
import { CopilotButton } from "./CopilotButton";
import { CopilotPanel, MAX_QUESTION } from "./CopilotPanel";
import { clear, close, toggle } from "./conversation";
import { DONE, MOVE, liveReply, mockCopilot, reply } from "./test-copilot";

beforeEach(() => startSignedIn());
afterEach(() => {
  clear();
  close();
  vi.unstubAllGlobals();
});

const STEP = { kind: "step", call_id: "a", text: "Reading the deals", method: "GET", path: "/api/deals" } as const;

function open() {
  toggle();
  return renderApp(<CopilotPanel />);
}

const box = () => screen.getByRole("textbox", { name: "Message to Copilot" });

async function ask(text: string) {
  await user().type(box(), `${text}{Enter}`);
}

describe("the panel", () => {
  it("opens with its focus in the text box, names the model and offers three examples", async () => {
    mockCopilot({ status: { ready: true, model: "openai/some-model" } });
    open();
    expect(document.activeElement).toBe(box());
    expect(await screen.findByText("openai/some-model")).toBeTruthy();
    expect(screen.getByText("Ask about your customers, deals, bills or books, or ask for a change.")).toBeTruthy();
    for (const example of [
      "Which deals are late?",
      "What do we owe this month?",
      "How much cash will we have in three months?",
    ]) {
      expect(screen.getByRole("button", { name: example })).toBeTruthy();
    }
  });

  it("sends an example when it's pressed", async () => {
    const { sent } = mockCopilot({ chats: [reply({ kind: "text", text: "None." }, DONE)] });
    open();
    await user().click(screen.getByRole("button", { name: "Which deals are late?" }));
    expect(sent[0].messages).toEqual([{ role: "user", content: "Which deals are late?" }]);
    expect(await screen.findByText("None.")).toBeTruthy();
  });

  it("sends on Enter, starts a line on Shift and Enter, and takes up to 4,000 characters", async () => {
    const { sent } = mockCopilot({ chats: [reply(DONE)] });
    open();
    expect(box().getAttribute("maxlength")).toBe(String(MAX_QUESTION));
    expect(MAX_QUESTION).toBe(4000);
    await user().type(box(), "One{Shift>}{Enter}{/Shift}Two");
    expect(sent).toHaveLength(0);
    await user().keyboard("{Enter}");
    expect(sent[0].messages[0].content).toBe("One\nTwo");
    expect((box() as HTMLTextAreaElement).value).toBe("");
  });

  it("has Send off while the box is empty", async () => {
    mockCopilot();
    open();
    expect((screen.getByRole("button", { name: /Send/ }) as HTMLButtonElement).disabled).toBe(true);
    await user().type(box(), "Hi");
    expect((screen.getByRole("button", { name: /Send/ }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("shows a step as working, then ticked, with its call, before the reply that follows", async () => {
    const live = liveReply();
    mockCopilot({ chats: [live.response] });
    open();
    await ask("Which deals are late?");
    live.push(STEP);
    const working = await screen.findByText("Reading the deals");
    expect(within(working.closest("li")!).getByText("Working:", { exact: false })).toBeTruthy();
    expect(screen.getByText("GET /api/deals").className).toContain("font-mono");
    live.push({ kind: "step_done", call_id: "a", ok: true }, { kind: "text", text: "Two." }, DONE);
    live.end();
    await screen.findByText("Two.");
    expect(within(working.closest("li")!).getByText("Done:", { exact: false })).toBeTruthy();
  });

  it("shows a failed call with the API's own words, and a call that wasn't made with its reason", async () => {
    mockCopilot({
      chats: [
        reply(
          STEP,
          { kind: "step_done", call_id: "a", ok: false, message: "Deal not found" },
          {
            kind: "refused",
            call_id: "b",
            text: "The Copilot never marks a bill paid or unpaid. Do that on the bill's page in Bills.",
          },
          DONE,
        ),
      ],
    });
    open();
    await ask("Show it");
    expect(await screen.findByText("Deal not found")).toBeTruthy();
    const refused = screen.getByText(/never marks a bill paid/).closest("li")!;
    expect(within(refused).getByText("Not allowed:", { exact: false })).toBeTruthy();
    expect(refused.querySelector("svg")).toBeTruthy();
  });

  it("draws a reply with markup as text", async () => {
    mockCopilot({ chats: [reply({ kind: "text", text: "<img src=x onerror=alert(1)> <b>bold</b>" }, DONE)] });
    const { container } = open();
    await ask("Hi");
    expect(
      await screen.findByText(
        (_, element) => element?.tagName === "P" && element.textContent === "<img src=x onerror=alert(1)> <b>bold</b>",
      ),
    ).toBeTruthy();
    expect(container.querySelector("img, b")).toBeNull();
  });

  it("sets money and counts in a reply in the mono font", async () => {
    mockCopilot({ chats: [reply({ kind: "text", text: "There are 36 open deals worth $1,250.50." }, DONE)] });
    open();
    await ask("Hi");
    const figures = (await screen.findAllByText(/^(36|\$1,250\.50)$/)).map((element) => element.className);
    expect(figures).toEqual(["font-mono", "font-mono"]);
  });

  it("turns Send into Stop while a reply is on its way, and Stop keeps what was shown", async () => {
    const live = liveReply();
    mockCopilot({ chats: [live.response] });
    open();
    await ask("Hi");
    live.push(STEP);
    await screen.findByText("Reading the deals");
    await user().click(screen.getByRole("button", { name: "Stop" }));
    await waitFor(() => expect(screen.getByRole("button", { name: /Send/ })).toBeTruthy());
    expect(screen.getByText("Reading the deals")).toBeTruthy();
  });

  it("turns the text box off while a change waits, and says so", async () => {
    mockCopilot({ chats: [reply({ kind: "proposal", ...MOVE }, DONE)] });
    open();
    await ask("Move it");
    expect(await screen.findByText(MOVE.text)).toBeTruthy();
    expect((box() as HTMLTextAreaElement).disabled).toBe(true);
    expect(box().getAttribute("placeholder")).toBe("Answer the change above first");
  });

  it("makes the change when the named button is pressed, and the card becomes a line", async () => {
    const { sent } = mockCopilot({
      chats: [
        reply({ kind: "proposal", ...MOVE }, DONE),
        reply(
          { ...STEP, call_id: MOVE.call_id, method: "POST", path: "/api/deals/7/move" },
          { kind: "step_done", call_id: MOVE.call_id, ok: true },
          { kind: "text", text: "Moved." },
          DONE,
        ),
      ],
    });
    const { client } = open();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    await ask("Move it");
    await user().click(await screen.findByRole("button", { name: "Move deal" }));
    expect(await screen.findByText("Moved.")).toBeTruthy();
    expect(sent[1].approval).toMatchObject({ call_id: MOVE.call_id, approved: true });
    expect(screen.queryByRole("button", { name: "Move deal" })).toBeNull();
    expect(invalidate).toHaveBeenCalled();
  });

  it("makes no call on Cancel and says it was cancelled", async () => {
    const { sent } = mockCopilot({
      chats: [reply({ kind: "proposal", ...MOVE }, DONE), reply({ kind: "text", text: "Left it." }, DONE)],
    });
    open();
    await ask("Move it");
    await user().click(await screen.findByRole("button", { name: "Cancel" }));
    expect(await screen.findByText("Cancelled: Move deal")).toBeTruthy();
    expect(sent[1].approval).toMatchObject({ approved: false });
  });

  it("clears with New conversation", async () => {
    mockCopilot({ chats: [reply({ kind: "text", text: "Hello." }, DONE)] });
    open();
    await ask("Hi");
    await screen.findByText("Hello.");
    await user().click(screen.getByRole("button", { name: "New conversation" }));
    expect(screen.queryByText("Hello.")).toBeNull();
    expect(screen.getByText("Ask about your customers, deals, bills or books, or ask for a change.")).toBeTruthy();
  });
});

describe("closing", () => {
  it("returns focus to the Copilot button on Close and on Escape inside the panel", async () => {
    mockCopilot();
    renderApp(
      <>
        <CopilotButton />
        <CopilotPanel />
      </>,
    );
    const button = screen.getByRole("button", { name: "Copilot" });
    await user().click(screen.getByRole("button", { name: "Close" }));
    expect(document.activeElement).toBe(button);
    toggle();
    await user().type(box(), "{Escape}");
    expect(document.activeElement).toBe(button);
    expect(button.getAttribute("aria-pressed")).toBe("false");
  });
});

describe("warnings", () => {
  it("shows no key as the panel opens, with no chat call made", async () => {
    const { paths } = mockCopilot({ status: { ready: false, model: "openrouter/free", problem: "no_key" } });
    open();
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Copilot needs an OpenRouter key. Set OPENROUTER_API_KEY, then restart Accountable.",
    );
    expect(paths.some((path) => path.includes("chat"))).toBe(false);
  });

  it.each([
    ["bad_key", "OpenRouter didn't accept the key. Check OPENROUTER_API_KEY, then restart Accountable.", null],
    [
      "bad_model",
      'OpenRouter can\'t use the model "x". Check OPENROUTER_MODEL, or remove it to use openrouter/free.',
      null,
    ],
    ["too_long", "This conversation is too long for the model. Start a new conversation.", "New conversation"],
    [
      "limit_reached",
      "OpenRouter's limit for this key has been reached. Try again later, or check the key's credit.",
      "Try again",
    ],
    ["unreachable", "Couldn't reach OpenRouter. Try again.", "Try again"],
  ] as const)("shows %s from the backend and keeps the conversation", async (problem, text, button) => {
    mockCopilot({ chats: [reply({ kind: "warning", problem, text })] });
    open();
    await ask("Hello there");
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(text);
    expect(screen.getByText("Hello there")).toBeTruthy();
    if (button) expect(within(alert).getByRole("button", { name: button })).toBeTruthy();
  });

  it("sends the last question again on Try again", async () => {
    const { sent } = mockCopilot({
      chats: [
        reply({ kind: "warning", problem: "unreachable", text: "Couldn't reach OpenRouter. Try again." }),
        reply({ kind: "text", text: "Back." }, DONE),
      ],
    });
    open();
    await ask("Hello there");
    await user().click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Back.")).toBeTruthy();
    expect(sent[1].messages).toEqual(sent[0].messages);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says it couldn't check Copilot, with Try again, when the status can't be read", async () => {
    mockCopilot({ status: Response.json({ detail: "Something went wrong." }, { status: 500 }) });
    open();
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Couldn't check Copilot. Try again.");
    expect(within(alert).getByRole("button", { name: "Try again" })).toBeTruthy();
  });
});
