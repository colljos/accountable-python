import { afterEach, describe, expect, it, vi } from "vitest";

import { DONE, liveReply, mockCopilot, reply } from "./test-copilot";
import { MAX_REQUEST_BYTES, StreamFailed, chat } from "./stream";
import type { CopilotEvent } from "./queries";

afterEach(() => vi.unstubAllGlobals());

async function eventsOf(messages = [{ role: "user" as const, content: "Hello" }]) {
  const found: CopilotEvent[] = [];
  for await (const event of chat(messages, null, new AbortController().signal)) found.push(event);
  return found;
}

describe("the chat stream", () => {
  it("gives each event in order", async () => {
    mockCopilot({ chats: [reply({ kind: "text", text: "Hi" }, DONE)] });
    expect((await eventsOf()).map((event) => event.kind)).toEqual(["text", "done"]);
  });

  it("gives an event as soon as its line arrives, not at the end of the reply", async () => {
    const live = liveReply();
    mockCopilot({ chats: [live.response] });
    const events = chat([{ role: "user", content: "Hello" }], null, new AbortController().signal);
    live.push({ kind: "step", call_id: "a", text: "Reading the deals", method: "GET", path: "/api/deals" });
    expect((await events.next()).value).toMatchObject({ kind: "step", call_id: "a" });
    live.push(DONE);
    live.end();
    expect((await events.next()).value).toMatchObject({ kind: "done" });
    expect((await events.next()).done).toBe(true);
  });

  it("joins a line that arrives in two pieces", async () => {
    const encoder = new TextEncoder();
    const line = `${JSON.stringify({ kind: "text", text: "Whole" })}\n${JSON.stringify(DONE)}\n`;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(line.slice(0, 12)));
        controller.enqueue(encoder.encode(line.slice(12)));
        controller.close();
      },
    });
    mockCopilot({ chats: [new Response(body)] });
    expect(await eventsOf()).toHaveLength(2);
  });

  it("sends the conversation and the approval, with the token", async () => {
    const { sent } = mockCopilot({ chats: [reply(DONE)] });
    await eventsOf();
    expect(sent).toEqual([{ messages: [{ role: "user", content: "Hello" }], approval: null }]);
  });

  it("gives Too long at once for a conversation over 1.5 MB, with no request", async () => {
    const { paths } = mockCopilot();
    const big = [{ role: "user" as const, content: "x".repeat(MAX_REQUEST_BYTES) }];
    expect(await eventsOf(big)).toEqual([expect.objectContaining({ kind: "warning", problem: "too_long" })]);
    expect(paths).toEqual([]);
  });

  it.each([
    ["a reply that stops before its last event", () => reply({ kind: "text", text: "Half" })],
    ["a reply that isn't events", () => new Response("not json\n")],
    ["a reply with an event of no kind", () => new Response('{"kind":"nothing"}\n')],
    ["an error from the server", () => new Response("Bad gateway", { status: 502 })],
  ])("fails as can't reach for %s", async (_name, make) => {
    mockCopilot({ chats: [make()] });
    await expect(eventsOf()).rejects.toBeInstanceOf(StreamFailed);
  });

  it("fails as can't reach when the connection can't be made", async () => {
    mockCopilot({ chats: [new TypeError("Failed to fetch")] });
    await expect(eventsOf()).rejects.toBeInstanceOf(StreamFailed);
  });
});
