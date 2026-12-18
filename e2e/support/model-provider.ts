// A stand-in for OpenRouter that plays shared/copilot-scenarios.json, one scenario at a time (Z25).
// scripts/test-servers.mjs starts one for each Playwright worker, and a test picks the scenario
// through its control route, so no test reaches OpenRouter or needs a key.

import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCENARIOS = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "shared",
  "copilot-scenarios.json",
);

type Reply = {
  text?: string;
  calls?: { name: string; arguments: unknown }[];
  status?: number;
  body?: unknown;
  fail?: "connect" | "timeout" | "garbage";
};

/** A whole string such as {{deal_id}} becomes the value given, so a number stays one. */
export function fill(value: unknown, values: Record<string, unknown>): unknown {
  if (typeof value === "string") {
    const whole = /^\{\{(\w+)\}\}$/.exec(value);
    if (whole) return values[whole[1]];
    return value.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => String(values[name]));
  }
  if (Array.isArray(value)) return value.map((item) => fill(item, values));
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, fill(item, values)]));
  }
  return value;
}

function message(reply: Reply, number: number) {
  const calls = (reply.calls ?? []).map((call, index) => ({
    id: call.id ?? `call_${number}_${index + 1}`,
    type: "function",
    function: { name: call.name, arguments: JSON.stringify(call.arguments) },
  }));
  return { role: "assistant", content: reply.text ?? null, ...(calls.length > 0 ? { tool_calls: calls } : {}) };
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
  });
}

function send(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

/** Plays a reply's failure: a refused connection drops the socket, a timeout never answers. */
function fail(how: Reply["fail"], response: ServerResponse) {
  if (how === "connect") response.socket?.destroy();
  else if (how === "garbage") response.writeHead(200).end("this is not what the model sends");
  // A timeout is left unanswered until the backend gives up, or the test ends.
}

export function startModelProvider(port: number): Server {
  const scenarios = JSON.parse(readFileSync(SCENARIOS, "utf8")) as Record<string, Reply[]>;
  let replies: Reply[] = [];
  let played = 0;
  let asked = 0;

  const server = createServer(async (request, response) => {
    const body = await readBody(request);
    if (request.url === "/__scenario" && request.method === "POST") {
      const { scenario, values = {} } = JSON.parse(body) as { scenario: string; values?: Record<string, unknown> };
      replies = fill(scenarios[scenario], values) as Reply[];
      played = 0;
      asked = 0;
      send(response, 200, { scenario });
    } else if (request.url === "/__asked") {
      send(response, 200, { asked });
    } else if (request.url === "/chat/completions" && request.method === "POST") {
      asked += 1;
      const reply = replies[played];
      played += 1;
      if (reply === undefined)
        send(response, 500, { error: { message: "The scenario has no more replies", code: 500 } });
      else if (reply.fail) fail(reply.fail, response);
      else if (reply.status) send(response, reply.status, reply.body);
      else send(response, 200, { choices: [{ message: message(reply, played) }] });
    } else {
      send(response, 404, { detail: "No such route" });
    }
  });
  return server.listen(port, "127.0.0.1");
}
