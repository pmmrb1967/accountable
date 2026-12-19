import { ArrowUp, Search, X } from "lucide-react";
import { useEffect, useRef, type FormEvent, type KeyboardEvent } from "react";
import { useCopilotStatus } from "../../api/hooks";
import type { CopilotErrorKind } from "../../api/types";
import { ChangeCard } from "./ChangeCard";
import { PANEL_ID } from "./CopilotButton";
import { useCopilot } from "./CopilotContext";
import type { Turn } from "./conversation";

/** What the panel says when the Copilot can't answer (R96). */
export const ERROR_MESSAGES: Record<
  Exclude<CopilotErrorKind, "session">,
  string
> = {
  no_key:
    "The Copilot isn't set up yet: it needs an OpenRouter key. Whoever runs Accountable adds it as OPENROUTER_API_KEY.",
  rate_limited:
    "The free model's limit is reached. Try again in a minute; if today's limit is used up, tomorrow.",
  bad_key: "OpenRouter refused the Copilot's key.",
  no_credit: "The OpenRouter account has run out of credit.",
  too_many_steps:
    "That question needs too many steps. Try asking for less at once.",
  failed: "The Copilot couldn't answer just now. Try again.",
};

const EXAMPLES = [
  "Which deals close this month?",
  "What follow-ups are overdue?",
  "Log a call with Ada Acmeson",
];

function Spinner() {
  return (
    <span className="copilot-spinner" role="status" aria-label="Working" />
  );
}

function TurnView({ turn, working }: { turn: Turn; working: boolean }) {
  const { settle } = useCopilot();
  return (
    <div className="copilot-turn">
      <p className="copilot-question">{turn.question}</p>
      {turn.lookups.length > 0 && (
        <ul className="copilot-lookups">
          {turn.lookups.map((label, i) => (
            <li key={i}>
              <Search size={13} aria-hidden />
              {label}
              {working && i === turn.lookups.length - 1 && <Spinner />}
            </li>
          ))}
        </ul>
      )}
      {working && turn.lookups.length === 0 && (
        <p className="copilot-working">
          <Spinner />
        </p>
      )}
      {/* Plain text only, never HTML or Markdown (R93). */}
      {turn.answer && <p className="copilot-answer">{turn.answer}</p>}
      {turn.cards.map((card) => (
        <ChangeCard
          key={card.proposal.id}
          card={card}
          waiting={working}
          onSettle={(state, words) => settle(card.proposal.id, state, words)}
        />
      ))}
    </div>
  );
}

function EmptyState({ onPick }: { onPick: (text: string) => void }) {
  return (
    <div className="copilot-empty">
      <p>
        Ask about your organizations, contacts, deals and follow-ups, or ask for
        a change. Nothing changes until you confirm it.
      </p>
      <div className="copilot-examples">
        {EXAMPLES.map((text) => (
          <button
            key={text}
            type="button"
            className="btn btn-secondary btn-small copilot-example"
            onClick={() => onPick(text)}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The Copilot panel at the right, below the top bar (spec copilot.md, Frontend). */
export function CopilotPanel() {
  const { setOpen, draft, setDraft, conversation, ask } = useCopilot();
  const { data: status } = useCopilotStatus();
  const box = useRef<HTMLTextAreaElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const { turns, working, error } = conversation;
  const ready = status?.ready === true;
  const notSetUp = status?.ready === false || error === "no_key";
  const message = notSetUp
    ? ERROR_MESSAGES.no_key
    : error && error !== "session"
      ? ERROR_MESSAGES[error]
      : null;

  useEffect(() => {
    if (ready) box.current?.focus();
  }, [ready]);

  // Escape anywhere in the panel closes it.
  useEffect(() => {
    const element = panel.current;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    element?.addEventListener("keydown", onKey);
    return () => element?.removeEventListener("keydown", onKey);
  }, [setOpen]);

  // The newest message is always in view.
  useEffect(() => {
    body.current?.scrollTo?.({ top: body.current.scrollHeight });
  }, [turns]);

  const send = (event?: FormEvent) => {
    event?.preventDefault();
    const question = draft.trim();
    if (question && ready && !working) void ask(question);
  };

  const onBoxKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) send(event);
  };

  const pick = (text: string) => {
    setDraft(text);
    box.current?.focus();
  };

  return (
    <aside
      id={PANEL_ID}
      className="copilot-panel"
      aria-label="Copilot"
      ref={panel}
    >
      <div className="copilot-head">
        <h2 className="copilot-title">Copilot</h2>
        <button
          type="button"
          className="icon-btn"
          aria-label="Close Copilot"
          onClick={() => setOpen(false)}
        >
          <X size={18} aria-hidden />
        </button>
      </div>
      <div className="copilot-body" ref={body}>
        {ready && turns.length === 0 && <EmptyState onPick={pick} />}
        {turns.map((turn, i) => (
          <TurnView
            key={i}
            turn={turn}
            working={working && i === turns.length - 1}
          />
        ))}
      </div>
      {message && (
        <p className="form-error copilot-error" role="alert">
          {message}
        </p>
      )}
      <form className="copilot-box" onSubmit={send}>
        <textarea
          ref={box}
          rows={1}
          aria-label="Ask the Copilot"
          placeholder="Ask the Copilot"
          value={draft}
          disabled={!ready || working}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onBoxKey}
        />
        <button
          type="submit"
          className="copilot-send"
          aria-label="Send"
          disabled={!ready || working || !draft.trim()}
        >
          <ArrowUp size={18} aria-hidden />
        </button>
      </form>
    </aside>
  );
}
