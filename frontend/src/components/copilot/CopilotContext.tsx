// The Copilot's state, above the routes: whether the panel is open, the box's text
// and the conversation, so all three survive closing the panel and moving between
// pages (R86). It sits inside the signed-in tree, so signing out drops it (R67).
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from "react";
import { ApiError, apiStream } from "../../api/client";
import type { CopilotErrorKind, CopilotEvent } from "../../api/types";
import { sessionRefused } from "../../auth/connection";
import type { Description } from "./allowed";
import {
  EMPTY,
  outgoing,
  reduce,
  type CardState,
  type Conversation,
} from "./conversation";

interface Copilot {
  open: boolean;
  setOpen(open: boolean): void;
  draft: string;
  setDraft(text: string): void;
  conversation: Conversation;
  ask(question: string): Promise<void>;
  settle(id: string, state: CardState, words?: Description): void;
}

const CopilotContext = createContext<Copilot | null>(null);

function kindOf(error: unknown): CopilotErrorKind {
  return error instanceof ApiError &&
    error.status === 503 &&
    error.message === "no_key"
    ? "no_key"
    : "failed";
}

export function CopilotProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [conversation, dispatch] = useReducer(reduce, EMPTY);

  const ask = useCallback(
    async (question: string) => {
      const messages = outgoing(conversation, question);
      dispatch({ type: "ask", question });
      setDraft("");
      let ending: CopilotErrorKind | null = "failed";
      const onEvent = (raw: unknown) => {
        const event = raw as CopilotEvent;
        dispatch({ type: "event", event });
        if (event.type === "done") ending = null;
        if (event.type === "error") ending = event.kind;
      };
      try {
        await apiStream("/copilot", { messages }, onEvent);
      } catch (error) {
        // A refused token has already ended the session (R66).
        if (error instanceof ApiError && error.status === 401) {
          dispatch({ type: "fail", kind: "session" });
          return;
        }
        ending = kindOf(error);
      }
      if (ending === null) return;
      // The question stays in the box to send again (R96).
      if (ending === "session") sessionRefused();
      else setDraft(question);
      dispatch({ type: "fail", kind: ending });
    },
    [conversation],
  );

  const settle = useCallback(
    (id: string, state: CardState, words?: Description) =>
      dispatch({ type: "settle", id, state, words }),
    [],
  );

  const value = useMemo(
    () => ({ open, setOpen, draft, setDraft, conversation, ask, settle }),
    [open, draft, conversation, ask, settle],
  );
  return (
    <CopilotContext.Provider value={value}>{children}</CopilotContext.Provider>
  );
}

export function useCopilot(): Copilot {
  const copilot = useContext(CopilotContext);
  if (!copilot) throw new Error("useCopilot needs a CopilotProvider");
  return copilot;
}
