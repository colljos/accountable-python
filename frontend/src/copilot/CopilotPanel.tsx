import { useQueryClient } from "@tanstack/react-query";
import { ArrowUp, Plus, X } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";

import { ChangeCard } from "./ChangeCard";
import { COPILOT_BUTTON } from "./CopilotButton";
import { Step } from "./Step";
import { Warning } from "./Warning";
import { answer, clear, close, send, stop, tryAgain, useCopilot, type Item } from "./conversation";
import { useCopilotStatus, type WarningKind } from "./queries";

export const MAX_QUESTION = 4000;
const MAX_LINES = 5;
const EXAMPLES = ["Which deals are late?", "What do we owe this month?", "How much cash will we have in three months?"];
const INTRO = "Ask about your customers, deals, bills or books, or ask for a change.";
const NO_KEY = "Copilot needs an OpenRouter key. Set OPENROUTER_API_KEY, then restart Accountable.";
const COULDNT_CHECK = "Couldn't check Copilot. Try again.";

function closeAndReturnFocus() {
  close();
  document.getElementById(COPILOT_BUTTON)?.focus();
}

function Line({
  item,
  waitingFor,
  onAnswer,
}: {
  item: Item;
  waitingFor: string | null;
  onAnswer: (ok: boolean) => void;
}) {
  switch (item.kind) {
    case "user":
      return (
        <li className="flex justify-end">
          <p className="max-w-[85%] rounded-card bg-sea-green px-3 py-2 break-words whitespace-pre-wrap text-midnight">
            {item.text}
          </p>
        </li>
      );
    case "reply":
      return (
        <li className="flex">
          <p className="max-w-[92%] rounded-card bg-page px-3 py-2 break-words whitespace-pre-wrap">
            {monoFigures(item.text)}
          </p>
        </li>
      );
    case "step":
      return <Step step={item} />;
    case "card":
      return <ChangeCard proposal={item.proposal} waiting={waitingFor === item.proposal.call_id} onAnswer={onAnswer} />;
  }
}

/** Escape inside the panel closes it and puts focus back on the Copilot button (Z3). */
function useEscapeToClose(panel: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = panel.current;
    const onKeyDown = (event: globalThis.KeyboardEvent) => event.key === "Escape" && closeAndReturnFocus();
    element?.addEventListener("keydown", onKeyDown);
    return () => element?.removeEventListener("keydown", onKeyDown);
  }, [panel]);
}

/** Keeps the newest line in view, unless the teammate has scrolled up to read (screens). */
function useStayAtBottom(dependency: unknown) {
  const box = useRef<HTMLDivElement>(null);
  const stuck = useRef(true);
  useEffect(() => {
    const element = box.current;
    if (element && stuck.current) element.scrollTop = element.scrollHeight;
  }, [dependency]);
  const onScroll = () => {
    const element = box.current;
    if (element) stuck.current = element.scrollHeight - element.scrollTop - element.clientHeight < 24;
  };
  return { box, onScroll };
}

function Composer({
  working,
  waiting,
  onSend,
}: {
  working: boolean;
  waiting: boolean;
  onSend: (text: string) => void;
}) {
  const [text, setText] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => input.current?.focus(), []);

  function submit() {
    if (text.trim() === "" || working || waiting) return;
    onSend(text);
    setText("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    submit();
  }

  const lines = Math.min(MAX_LINES, Math.max(1, text.split("\n").length));
  return (
    <div className="flex items-end gap-2">
      <textarea
        ref={input}
        aria-label="Message to Copilot"
        placeholder={waiting ? "Answer the change above first" : "Ask Copilot"}
        value={text}
        rows={lines}
        maxLength={MAX_QUESTION}
        disabled={waiting}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
        className="input min-w-0 flex-1 resize-none py-2"
      />
      {working ? (
        <button type="button" className="btn btn-secondary flex-none" onClick={stop}>
          Stop
        </button>
      ) : (
        <button
          type="button"
          className="btn btn-primary flex-none"
          disabled={text.trim() === "" || waiting}
          onClick={submit}
        >
          Send
          <ArrowUp size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function Empty({ onAsk }: { onAsk: (text: string) => void }) {
  return (
    <div className="p-1">
      <p className="text-muted">{INTRO}</p>
      <ul className="mt-3 flex flex-col items-start gap-2">
        {EXAMPLES.map((example) => (
          <li key={example}>
            <button type="button" className="btn btn-secondary bg-page" onClick={() => onAsk(example)}>
              {example}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="inline-flex size-8 items-center justify-center rounded-control hover:bg-page"
    >
      {children}
    </button>
  );
}

/** The panel beside the page: header, the conversation, a warning when there is one, and the text box (Z1 to Z7, Z26). */
export function CopilotPanel() {
  const { items, working, warning, waiting } = useCopilot();
  const queryClient = useQueryClient();
  const status = useCopilotStatus(true);
  const { box, onScroll } = useStayAtBottom(items);
  const panel = useRef<HTMLElement>(null);
  useEscapeToClose(panel);
  const changed = () => void queryClient.invalidateQueries();

  const shown =
    warning ?? (status.data?.problem === "no_key" ? { problem: "no_key" as WarningKind, text: NO_KEY } : null);
  const unknown = status.isError && shown === null;

  return (
    <aside
      aria-label="Copilot"
      ref={panel}
      className="sticky top-3 mt-3 mr-5 mb-3 flex h-[calc(100vh-92px)] w-[400px] flex-none flex-col gap-3 rounded-panel bg-panel p-4"
    >
      <header className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-[20px] leading-7 font-semibold">Copilot</h2>
          {status.data && <p className="truncate font-mono text-xs text-muted">{status.data.model}</p>}
        </div>
        <IconButton label="New conversation" onClick={clear}>
          <Plus size={17} aria-hidden="true" />
        </IconButton>
        <IconButton label="Close" onClick={closeAndReturnFocus}>
          <X size={17} aria-hidden="true" />
        </IconButton>
      </header>
      <div ref={box} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto">
        {items.length === 0 ? (
          <Empty onAsk={(text) => void send(text, changed)} />
        ) : (
          <ol aria-label="Conversation" className="flex flex-col gap-2">
            {items.map((item) => (
              <Line
                key={item.id}
                item={item}
                waitingFor={waiting?.call_id ?? null}
                onAnswer={(ok) => void answer(ok, changed)}
              />
            ))}
          </ol>
        )}
      </div>
      {shown && (
        <Warning
          problem={shown.problem}
          text={shown.text}
          onNewConversation={clear}
          onTryAgain={() => void tryAgain(changed)}
        />
      )}
      {unknown && (
        <Warning
          problem="check_failed"
          text={COULDNT_CHECK}
          onNewConversation={clear}
          onTryAgain={() => void status.refetch()}
        />
      )}
      <Composer working={working} waiting={waiting !== null} onSend={(text) => void send(text, changed)} />
    </aside>
  );
}

/** Money and counts in a reply are set in the mono font (Z6); the text stays plain, so nothing the model sends is markup. */
function monoFigures(text: string): ReactNode[] {
  return text.split(/(-?\$?\d[\d,]*(?:\.\d+)?%?)/).map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} className="font-mono">
        {part}
      </span>
    ) : (
      part
    ),
  );
}
