import { useQuery } from "@tanstack/react-query";

import { api } from "../lib/api";

/** Whether the Copilot has a key, and which model it uses (Z23, Z26). Makes no call to OpenRouter. */
export type CopilotStatus = { ready: boolean; model: string; problem?: "no_key" | null };

/** Read once the panel is open, so nothing is asked of the backend while it's closed (Z29). */
export function useCopilotStatus(enabled: boolean) {
  return useQuery({ queryKey: ["copilot"], queryFn: () => api<CopilotStatus>("/copilot"), enabled });
}

export type WarningKind = "no_key" | "bad_key" | "bad_model" | "too_long" | "limit_reached" | "unreachable";

/** One message of the conversation, in the form the model's chat completions takes, which the backend sends back (Z31). */
export type ModelMessage = {
  role: "user" | "assistant" | "tool";
  content?: string | null;
  tool_calls?: unknown[];
  tool_call_id?: string;
};

export type Call = { name: string; arguments: Record<string, unknown> };

export type Proposal = {
  call_id: string;
  button: string;
  text: string;
  details: { label: string; value: string }[];
  call: Call;
};

/** The answer to a change card, sent with the conversation (Z16). */
export type Approval = { call_id: string; approved: boolean; call: Call };

/** One line of the chat route's stream (backend.md). */
export type CopilotEvent =
  | { kind: "step"; call_id: string; text: string; method: string; path: string }
  | { kind: "step_done"; call_id: string; ok: boolean; message?: string }
  | { kind: "refused"; call_id: string; text: string }
  | ({ kind: "proposal" } & Proposal)
  | { kind: "text"; text: string }
  | { kind: "warning"; problem: WarningKind; text: string }
  | { kind: "done"; messages: ModelMessage[] };
