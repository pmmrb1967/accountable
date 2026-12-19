// The Copilot's conversation, held in the browser while the page is open
// (spec concern 28): what the panel shows, and the messages sent with each question.
import type {
  CopilotErrorKind,
  CopilotEvent,
  CopilotMessage,
  Proposal,
} from "../../api/types";
import type { Description } from "./allowed";

/** Only the last 40 messages go with a question (concern 28). */
export const KEPT_MESSAGES = 40;

export type CardState =
  | { status: "pending" }
  | { status: "confirmed"; result: unknown }
  | { status: "cancelled" }
  | { status: "failed"; detail: string }
  /** Its question failed before the Copilot finished, so it can't be confirmed. */
  | { status: "dropped" };

export interface Card {
  proposal: Proposal;
  state: CardState;
  /** What the card said when it was settled, so later changes to the record
   * don't rewrite it. */
  words?: Description;
}

/** One question, with what the Copilot did and said about it. */
export interface Turn {
  question: string;
  lookups: string[];
  cards: Card[];
  answer: string | null;
}

export interface Conversation {
  turns: Turn[];
  /** The messages to send with the next question, as the backend last gave them. */
  kept: CopilotMessage[];
  working: boolean;
  error: CopilotErrorKind | null;
}

export const EMPTY: Conversation = {
  turns: [],
  kept: [],
  working: false,
  error: null,
};

export type Action =
  | { type: "ask"; question: string }
  | { type: "event"; event: CopilotEvent }
  | { type: "settle"; id: string; state: CardState; words?: Description }
  | { type: "fail"; kind: CopilotErrorKind };

function updateLastTurn(
  state: Conversation,
  change: (turn: Turn) => Turn,
): Conversation {
  const last = state.turns.at(-1);
  if (!last) return state;
  return { ...state, turns: [...state.turns.slice(0, -1), change(last)] };
}

/** A question that fails never tells the model what became of its cards, so they
 * can't be confirmed: asking again proposes them afresh. */
function dropWaitingCards(state: Conversation): Conversation {
  return updateLastTurn(state, (t) => ({
    ...t,
    cards: t.cards.map((c) =>
      c.state.status === "pending" ? { ...c, state: { status: "dropped" } } : c,
    ),
  }));
}

function applyEvent(state: Conversation, event: CopilotEvent): Conversation {
  switch (event.type) {
    case "lookup":
      return updateLastTurn(state, (t) => ({
        ...t,
        lookups: [...t.lookups, event.label],
      }));
    case "proposal": {
      const { id, method, path, body } = event;
      const card: Card = {
        proposal: { id, method, path, body },
        state: { status: "pending" },
      };
      return updateLastTurn(state, (t) => ({
        ...t,
        cards: [...t.cards, card],
      }));
    }
    case "answer":
      return updateLastTurn(state, (t) => ({ ...t, answer: event.text }));
    case "done":
      return { ...state, kept: event.messages, working: false };
    case "error":
      return { ...dropWaitingCards(state), working: false, error: event.kind };
  }
}

export function reduce(state: Conversation, action: Action): Conversation {
  switch (action.type) {
    case "ask": {
      const turn: Turn = {
        question: action.question,
        lookups: [],
        cards: [],
        answer: null,
      };
      return {
        ...state,
        turns: [...state.turns, turn],
        working: true,
        error: null,
      };
    }
    case "event":
      return applyEvent(state, action.event);
    case "settle":
      return {
        ...state,
        turns: state.turns.map((t) => ({
          ...t,
          cards: t.cards.map((c) =>
            c.proposal.id === action.id && c.state.status === "pending"
              ? { ...c, state: action.state, words: action.words }
              : c,
          ),
        })),
      };
    case "fail":
      return { ...dropWaitingCards(state), working: false, error: action.kind };
  }
}

/** What the model reads as the result of a card's `propose_change` call. */
function outcome(state: CardState): string | null {
  switch (state.status) {
    case "pending":
    case "dropped":
      return null;
    case "confirmed":
      return `Confirmed and saved. The API answered: ${JSON.stringify(state.result)}`;
    case "cancelled":
      return "Cancelled by the person. Nothing changed.";
    case "failed":
      return `The API refused it, so nothing changed: ${state.detail}`;
  }
}

/** The messages to send with `question`: the kept ones, with each settled card's
 * outcome as the result of its call (R91), then the question; the last 40. */
export function outgoing(
  state: Conversation,
  question: string,
): CopilotMessage[] {
  const outcomes = new Map<string, string>();
  for (const card of state.turns.flatMap((t) => t.cards)) {
    const text = outcome(card.state);
    if (text) outcomes.set(card.proposal.id, text);
  }
  const kept = state.kept.map((m) => {
    const text = m.role === "tool" && outcomes.get(m.tool_call_id ?? "");
    return text ? { ...m, content: text } : m;
  });
  const asked: CopilotMessage = { role: "user", content: question };
  return [...kept, asked].slice(-KEPT_MESSAGES);
}
