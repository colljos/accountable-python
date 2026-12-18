import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { signOut } from "../lib/session";
import { startSignedIn } from "../test-utils";
import { MOVE, DONE, liveReply, mockCopilot, reply } from "./test-copilot";
import type { CopilotEvent } from "./queries";
import { answer, clear, close, send, stop, toggle, tryAgain } from "./conversation";
import { useCopilot } from "./conversation";
import { renderHook } from "@testing-library/react";
import { act } from "react";

function now() {
  return renderHook(() => useCopilot()).result.current;
}

beforeEach(() => startSignedIn());
afterEach(() => {
  clear();
  close();
  vi.unstubAllGlobals();
});

const STEP = { kind: "step", call_id: "a", text: "Reading the deals", method: "GET", path: "/api/deals" } as const;
const STEP_DONE = { kind: "step_done", call_id: "a", ok: true } as const;

describe("the conversation", () => {
  it("starts closed and empty, and the button toggles it", () => {
    expect(now()).toMatchObject({ open: false, items: [], working: false, warning: null });
    toggle();
    expect(now().open).toBe(true);
    toggle();
    expect(now().open).toBe(false);
  });

  it("shows the question, then each step as it works and is ticked, then the reply", async () => {
    const live = liveReply();
    mockCopilot({ chats: [live.response] });
    const sending = send("Which deals are late?", vi.fn());
    live.push(STEP);
    await vi.waitFor(() => expect(now().items.map((item) => item.kind)).toEqual(["user", "step"]));
    expect(now().items[1]).toMatchObject({ state: "working", call: "GET /api/deals" });
    live.push(STEP_DONE, { kind: "text", text: "Two are late." }, DONE);
    live.end();
    await sending;
    expect(now().items.map((item) => item.kind)).toEqual(["user", "step", "reply"]);
    expect(now().items[1]).toMatchObject({ state: "done" });
    expect(now().working).toBe(false);
  });

  it("sends what the model saw back with the next question, since the backend keeps none", async () => {
    const { sent } = mockCopilot({ chats: [reply({ kind: "text", text: "Hello." }, DONE), reply(DONE)] });
    await send("First", vi.fn());
    await send("Second", vi.fn());
    expect(sent[1].messages.map((message) => message.content)).toEqual(["First", "Hello.", "Second"]);
  });

  it("keeps what was shown when Stop ends the reply, and shows a step that was working as stopped", async () => {
    const live = liveReply();
    mockCopilot({ chats: [live.response] });
    const sending = send("Which deals are late?", vi.fn());
    live.push(STEP);
    await vi.waitFor(() => expect(now().items).toHaveLength(2));
    stop();
    await sending;
    expect(now().working).toBe(false);
    expect(now().warning).toBeNull();
    expect(now().items[1]).toMatchObject({ state: "failed", message: "Stopped before it finished." });
  });

  it("waits at a change card, takes no new question, and sends the approval once however often it's answered", async () => {
    const { sent } = mockCopilot({
      chats: [
        reply({ kind: "proposal", ...MOVE }, DONE),
        reply({ ...STEP, call_id: MOVE.call_id, method: "POST" }, { ...STEP_DONE, call_id: MOVE.call_id }, DONE),
      ],
    });
    const changed = vi.fn();
    await send("Move it", changed);
    expect(now().waiting).toEqual(MOVE);
    await send("Another question", changed);
    expect(sent).toHaveLength(1);
    await Promise.all([answer(true, changed), answer(true, changed)]);
    expect(sent).toHaveLength(2);
    expect(sent[1].approval).toEqual({ call_id: MOVE.call_id, approved: true, call: MOVE.call });
    expect(now().waiting).toBeNull();
    expect(now().items.map((item) => item.kind)).toEqual(["user", "step"]);
  });

  it("invalidates what the page read after a change, and not after a read", async () => {
    mockCopilot({
      chats: [
        reply({ kind: "proposal", ...MOVE }, DONE),
        reply(
          { ...STEP, call_id: MOVE.call_id, method: "POST", path: "/api/deals/7/move" },
          { ...STEP_DONE, call_id: MOVE.call_id },
          DONE,
        ),
      ],
    });
    const changed = vi.fn();
    await send("Move it", changed);
    await answer(true, changed);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it("makes no call on Cancel, shows a Cancelled line and tells the model", async () => {
    const { sent } = mockCopilot({
      chats: [reply({ kind: "proposal", ...MOVE }, DONE), reply({ kind: "text", text: "Left it." }, DONE)],
    });
    const changed = vi.fn();
    await send("Move it", changed);
    await answer(false, changed);
    expect(sent[1].approval).toMatchObject({ approved: false });
    expect(changed).not.toHaveBeenCalled();
    expect(now().items.find((item) => item.kind === "step")).toMatchObject({
      label: "Cancelled",
      text: "Cancelled: Move deal",
    });
  });

  it("turns a failed connection into the can't-reach warning, keeping the conversation", async () => {
    mockCopilot({ chats: [new TypeError("Failed to fetch")] });
    await send("Hello", vi.fn());
    expect(now().warning).toEqual({ problem: "unreachable", text: "Couldn't reach OpenRouter. Try again." });
    expect(now().items.map((item) => item.kind)).toEqual(["user"]);
  });

  it("sends the last question again on Try again, without adding it twice", async () => {
    const { sent } = mockCopilot({
      chats: [new TypeError("Failed to fetch"), reply({ kind: "text", text: "Hello." }, DONE)],
    });
    await send("Hello", vi.fn());
    await tryAgain(vi.fn());
    expect(sent[1].messages).toEqual(sent[0].messages);
    expect(now().warning).toBeNull();
    expect(now().items.map((item) => item.kind)).toEqual(["user", "reply"]);
  });

  it("keeps what was done before a warning, so Try again doesn't ask for a change that already ran (Z27)", async () => {
    const done: CopilotEvent = {
      kind: "done",
      messages: [{ role: "tool", tool_call_id: "call_1_1", content: "Done." }],
    };
    const warning: CopilotEvent = {
      kind: "warning",
      problem: "unreachable",
      text: "Couldn't reach OpenRouter. Try again.",
    };
    const { sent } = mockCopilot({ chats: [reply(done, warning), reply({ kind: "text", text: "Done." }, DONE)] });
    await send("Move it", vi.fn());
    await tryAgain(vi.fn());
    expect(sent[1].messages.map((message) => message.role)).toEqual(["user", "tool"]);
  });

  it("is cleared by New conversation, and a waiting card is dropped with no call made", async () => {
    const { sent } = mockCopilot({ chats: [reply({ kind: "proposal", ...MOVE }, DONE)] });
    toggle();
    await send("Move it", vi.fn());
    clear();
    expect(now()).toMatchObject({ items: [], waiting: null, messages: [], open: true });
    expect(sent).toHaveLength(1);
  });

  it("is cleared by signing out, panel and waiting card with it", async () => {
    mockCopilot({ chats: [reply({ kind: "proposal", ...MOVE }, DONE)] });
    toggle();
    await send("Move it", vi.fn());
    await act(() => signOut());
    expect(now()).toMatchObject({ open: false, items: [], waiting: null, messages: [] });
  });

  it("writes nothing to either storage", async () => {
    mockCopilot({ chats: [reply({ kind: "text", text: "Hello." }, DONE)] });
    const writes = vi.spyOn(Storage.prototype, "setItem");
    toggle();
    await send("Hello", vi.fn());
    expect(writes).not.toHaveBeenCalled();
  });
});
