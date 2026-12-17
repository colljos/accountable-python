import { SESSION_ENDED, currentToken, endSession } from "../lib/session";
import type { Approval, CopilotEvent, ModelMessage } from "./queries";

/** Under the API's 2 MB limit, so a 413 is never reached: the panel sees it first (Z26). */
export const MAX_REQUEST_BYTES = 1_500_000;

export const TOO_LONG_WORDS = "This conversation is too long for the model. Start a new conversation.";
export const UNREACHABLE_WORDS = "Couldn't reach OpenRouter. Try again.";

/** The stream couldn't be read to its end: the backend wasn't there, or it was cut off. */
export class StreamFailed extends Error {}

const KINDS = ["step", "step_done", "refused", "proposal", "text", "warning", "done"];

function isEvent(value: unknown): value is CopilotEvent {
  return (
    typeof value === "object" &&
    value !== null &&
    "kind" in value &&
    typeof value.kind === "string" &&
    KINDS.includes(value.kind)
  );
}

function parse(line: string): CopilotEvent {
  let value: unknown;
  try {
    value = JSON.parse(line);
  } catch {
    throw new StreamFailed();
  }
  if (!isEvent(value)) throw new StreamFailed();
  return value;
}

/** Each complete line of the reply as it arrives, so a step shows when it happens (Z7). */
async function* lines(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let rest = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      rest += decoder.decode(value, { stream: !done });
      const found = rest.split("\n");
      rest = found.pop() ?? "";
      for (const line of found) if (line.trim() !== "") yield line;
      if (done) break;
    }
  } finally {
    reader.releaseLock();
  }
  if (rest.trim() !== "") yield rest;
}

async function send(body: string, signal: AbortSignal): Promise<Response> {
  const token = await currentToken();
  try {
    return await fetch("/api/copilot/chat", {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json", ...(token === null ? {} : { Authorization: `Bearer ${token}` }) },
      body,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new StreamFailed();
  }
}

/**
 * Sends the conversation and yields the events of the reply as they arrive. A conversation over 1.5 MB is
 * never sent: it gives Too long at once. A reply that stops before its last event throws StreamFailed.
 */
export async function* chat(
  messages: ModelMessage[],
  approval: Approval | null,
  signal: AbortSignal,
): AsyncGenerator<CopilotEvent> {
  const body = JSON.stringify({ messages, approval });
  if (new TextEncoder().encode(body).length > MAX_REQUEST_BYTES) {
    yield { kind: "warning", problem: "too_long", text: TOO_LONG_WORDS };
    return;
  }
  const reply = await send(body, signal);
  if (reply.status === 401) {
    endSession(SESSION_ENDED);
    return;
  }
  if (!reply.ok || reply.body === null) throw new StreamFailed();
  let finished = false;
  for await (const line of lines(reply.body)) {
    const event = parse(line);
    finished ||= event.kind === "done" || event.kind === "warning";
    yield event;
  }
  if (!finished) throw new StreamFailed();
}
