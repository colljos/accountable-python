import { useSyncExternalStore } from "react";

import { onSessionEnd } from "../lib/session";
import type { CopilotEvent, ModelMessage, Proposal, WarningKind } from "./queries";
import { StreamFailed, UNREACHABLE_WORDS, chat } from "./stream";

/** What a line of the conversation shows. Steps and cards are the Copilot's own lines (Z7, Z13). */
export type StepState = "working" | "done" | "failed" | "not-made";

export type Item =
  | { kind: "user"; id: number; text: string }
  | { kind: "reply"; id: number; text: string }
  | {
      kind: "step";
      id: number;
      callId: string;
      state: StepState;
      /** Says why a call wasn't made, such as "Not allowed" or "Cancelled". */
      label?: string;
      text: string;
      call?: string;
      method?: string;
      message?: string;
    }
  | { kind: "card"; id: number; proposal: Proposal };

export type Warning = { problem: WarningKind; text: string };

type State = {
  open: boolean;
  items: Item[];
  /** What the model has seen, sent back with each question, since the backend keeps none (Z31). */
  messages: ModelMessage[];
  working: boolean;
  warning: Warning | null;
  /** The change waiting for the teammate's answer, which is also an item. */
  waiting: Proposal | null;
  lastQuestion: string | null;
};

const EMPTY: State = {
  open: false,
  items: [],
  messages: [],
  working: false,
  warning: null,
  waiting: null,
  lastQuestion: null,
};

// In memory only: a reload starts again, and nothing is written to storage or the database (Z4).
let state: State = EMPTY;
let running: AbortController | null = null;
let nextId = 0;
const listeners = new Set<() => void>();

function change(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

export function useCopilot(): State {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}

function add(item: Item extends infer Each ? (Each extends { id: number } ? Omit<Each, "id"> : never) : never) {
  nextId += 1;
  change({ items: [...state.items, { ...item, id: nextId } as Item] });
}

/** Puts a step in the place of the card it answers, or after the last line. */
function addStep(item: Omit<Extract<Item, { kind: "step" }>, "id" | "kind">) {
  const place = state.items.findIndex((each) => each.kind === "card" && each.proposal.call_id === item.callId);
  nextId += 1;
  const step: Item = { kind: "step", id: nextId, ...item };
  if (place < 0) change({ items: [...state.items, step] });
  else change({ items: state.items.map((each, index) => (index === place ? step : each)) });
}

function updateStep(callId: string, changes: Partial<Extract<Item, { kind: "step" }>>) {
  change({
    items: state.items.map((each) => (each.kind === "step" && each.callId === callId ? { ...each, ...changes } : each)),
  });
}

function stepFor(callId: string) {
  return state.items.find((each) => each.kind === "step" && each.callId === callId);
}

function apply(event: CopilotEvent, changed: () => void) {
  switch (event.kind) {
    case "step":
      addStep({
        callId: event.call_id,
        state: "working",
        text: event.text,
        call: `${event.method} ${event.path}`,
        method: event.method,
      });
      break;
    case "step_done": {
      updateStep(event.call_id, { state: event.ok ? "done" : "failed", message: event.message });
      const step = stepFor(event.call_id);
      // After a change, the page behind the panel shows it at once (Z12).
      if (event.ok && step?.kind === "step" && step.method !== "GET") changed();
      break;
    }
    case "refused":
      addStep({ callId: event.call_id, state: "not-made", label: "Not allowed", text: event.text });
      break;
    case "proposal": {
      const proposal: Proposal = {
        call_id: event.call_id,
        button: event.button,
        text: event.text,
        details: event.details,
        call: event.call,
      };
      add({ kind: "card", proposal });
      change({ waiting: proposal });
      break;
    }
    case "text":
      add({ kind: "reply", text: event.text });
      break;
    case "warning":
      change({ warning: { problem: event.problem, text: event.text } });
      break;
    case "done":
      change({ messages: [...state.messages, ...event.messages] });
      break;
  }
}

/** Steps still working when a reply ends, whether by Stop or a failure, are shown as stopped, so none stays working. */
function settle() {
  change({
    working: false,
    items: state.items.map((each) =>
      each.kind === "step" && each.state === "working"
        ? { ...each, state: "failed" as const, message: "Stopped before it finished." }
        : each,
    ),
  });
}

async function run(approval: Parameters<typeof chat>[1], changed: () => void) {
  const controller = new AbortController();
  running = controller;
  change({ working: true, warning: null });
  try {
    for await (const event of chat(state.messages, approval, controller.signal)) apply(event, changed);
  } catch (error) {
    if (!controller.signal.aborted) {
      if (!(error instanceof StreamFailed)) throw error;
      change({ warning: { problem: "unreachable", text: UNREACHABLE_WORDS } });
    }
  } finally {
    if (running === controller) running = null;
    settle();
  }
}

/** Sends a question. One reply at a time, and none while a change waits for its answer (Z5, Z15). */
export function send(text: string, changed: () => void) {
  if (state.working || state.waiting || text.trim() === "") return;
  add({ kind: "user", text });
  change({ messages: [...state.messages, { role: "user", content: text }], lastQuestion: text });
  return run(null, changed);
}

/** Answers the change card: the named button, or Cancel. A second press finds no card, so it makes no second call (Z14). */
export function answer(approved: boolean, changed: () => void) {
  const proposal = state.waiting;
  if (!proposal || state.working) return;
  change({ waiting: null });
  if (!approved)
    addStep({ callId: proposal.call_id, state: "not-made", label: "Cancelled", text: `Cancelled: ${proposal.button}` });
  return run({ call_id: proposal.call_id, approved, call: proposal.call }, changed);
}

/** Sends the conversation again, for Try again after a warning (Z27). */
export function tryAgain(changed: () => void) {
  if (state.working || state.waiting || state.lastQuestion === null) return;
  return run(null, changed);
}

/** Ends the reply where it is, keeping what was shown (Z5). */
export function stop() {
  running?.abort();
}

export function toggle() {
  change({ open: !state.open });
}

export function close() {
  change({ open: false });
}

/** New conversation: ends any reply and drops a waiting card without making its call (Z4, Z15). */
export function clear() {
  running?.abort();
  running = null;
  change({ ...EMPTY, open: state.open });
}

// Signing out drops the conversation, a waiting card and the panel with them (Z30).
onSessionEnd(() => {
  running?.abort();
  running = null;
  change(EMPTY);
});
