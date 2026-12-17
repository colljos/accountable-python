import { vi } from "vitest";

import type { CopilotEvent, CopilotStatus, Proposal } from "./queries";

const NDJSON = { "content-type": "application/x-ndjson" };

/** A reply of events, as the chat route sends them. */
export function reply(...events: CopilotEvent[]): Response {
  return new Response(events.map((event) => `${JSON.stringify(event)}\n`).join(""), { headers: NDJSON });
}

/** A reply that stays open until the test ends it, so a step can be seen working. */
export function liveReply() {
  const encoder = new TextEncoder();
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start(started) {
      controller = started;
    },
  });
  return {
    response: new Response(body, { headers: NDJSON }),
    push: (...events: CopilotEvent[]) =>
      events.forEach((event) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`))),
    end: () => controller.close(),
  };
}

export const DONE: CopilotEvent = { kind: "done", messages: [{ role: "assistant", content: "Hello." }] };

export const MOVE: Proposal = {
  call_id: "call_1_1",
  button: "Move deal",
  text: "Move Harbour Retail renewal from Proposal to Negotiation",
  details: [],
  call: { name: "move_deal", arguments: { id: 7, body: { stage: "negotiation" } } },
};

type Chat = Response | Error | (() => Response);

export type Sent = {
  messages: { role: string; content?: string }[];
  approval: { call_id: string; approved: boolean } | null;
};

/**
 * Stands in for the backend's two Copilot routes. Each chat takes the next reply, or fails to connect for an
 * Error, and the bodies sent are kept. Any other address is a 404 with JSON, as the API answers.
 */
export function mockCopilot({ status, chats = [] }: { status?: CopilotStatus | Response; chats?: Chat[] } = {}) {
  const sent: Sent[] = [];
  const paths: string[] = [];
  const remaining = [...chats];
  const answerStatus =
    status instanceof Response ? status : Response.json(status ?? { ready: true, model: "openrouter/free" });
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    paths.push(`${init.method ?? "GET"} ${url}`);
    if (url === "/api/copilot") return answerStatus.clone();
    if (url !== "/api/copilot/chat") return Response.json({ detail: "No route in the test" }, { status: 404 });
    sent.push(JSON.parse(String(init.body)) as Sent);
    const next = remaining.shift();
    if (next === undefined) throw new Error("The test gave no reply for this chat.");
    if (next instanceof Error) throw next;
    const answer = typeof next === "function" ? next() : next;
    // As a browser does, an aborted request ends the reply being read.
    if (answer.body === null || !init.signal) return answer;
    return new Response(answer.body.pipeThrough(new TransformStream(), { signal: init.signal }), {
      headers: answer.headers,
    });
  });
  return { sent, paths };
}
