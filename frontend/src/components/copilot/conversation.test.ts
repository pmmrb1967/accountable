import { describe, expect, it } from "vitest";
import type { CopilotMessage, Proposal } from "../../api/types";
import { EMPTY, outgoing, reduce, type Conversation } from "./conversation";

const MOVE: Proposal = {
  id: "call_0",
  method: "PATCH",
  path: "/deals/1",
  body: { stage: "negotiation" },
};
const LOG: Proposal = {
  id: "call_1",
  method: "POST",
  path: "/activities",
  body: { type: "call", contact_id: 2, description: "Talked" },
};
const WAITING = "Proposed. Waiting for the person.";

function keptAfterProposals(): CopilotMessage[] {
  return [
    { role: "user", content: "Move it and log a call" },
    {
      role: "assistant",
      content: null,
      tool_calls: [MOVE, LOG].map((p) => ({
        id: p.id,
        type: "function",
        function: { name: "propose_change", arguments: "{}" },
      })),
    },
    { role: "tool", tool_call_id: MOVE.id, content: WAITING },
    { role: "tool", tool_call_id: LOG.id, content: WAITING },
    { role: "assistant", content: "Confirm below." },
  ];
}

function play(...steps: Parameters<typeof reduce>[1][]): Conversation {
  return steps.reduce(reduce, EMPTY);
}

describe("the conversation", () => {
  it("adds the question, then lookups, proposals and the answer in order", () => {
    const state = play(
      { type: "ask", question: "Which deals?" },
      { type: "event", event: { type: "lookup", label: "Looking up deals" } },
      { type: "event", event: { type: "proposal", ...MOVE } },
      { type: "event", event: { type: "answer", text: "One deal." } },
    );
    expect(state.working).toBe(true);
    expect(state.turns).toEqual([
      {
        question: "Which deals?",
        lookups: ["Looking up deals"],
        cards: [{ proposal: MOVE, state: { status: "pending" } }],
        answer: "One deal.",
      },
    ]);
  });

  it("keeps the messages `done` sends and stops working", () => {
    const kept = keptAfterProposals();
    const state = play(
      { type: "ask", question: "Hi" },
      { type: "event", event: { type: "done", messages: kept } },
    );
    expect(state.kept).toEqual(kept);
    expect(state.working).toBe(false);
  });

  it("stops working on an error and keeps its kind until the next question", () => {
    const failed = play(
      { type: "ask", question: "Hi" },
      { type: "event", event: { type: "error", kind: "rate_limited" } },
    );
    expect(failed).toMatchObject({ working: false, error: "rate_limited" });
    expect(reduce(failed, { type: "fail", kind: "failed" }).error).toBe(
      "failed",
    );
    expect(reduce(failed, { type: "ask", question: "Again" }).error).toBeNull();
  });

  it.each([
    [
      "an error event",
      { type: "event", event: { type: "error", kind: "rate_limited" } },
    ],
    ["a failed request", { type: "fail", kind: "failed" }],
  ] as const)(
    "drops the waiting cards of a question that ends in %s, so none can be confirmed",
    (_, ending) => {
      const ended = play(
        { type: "ask", question: "Move it and log a call" },
        { type: "event", event: { type: "proposal", ...MOVE } },
        { type: "event", event: { type: "proposal", ...LOG } },
        ending,
      );
      expect(ended.turns[0].cards.map((c) => c.state)).toEqual([
        { status: "dropped" },
        { status: "dropped" },
      ]);
      const settled = reduce(ended, {
        type: "settle",
        id: MOVE.id,
        state: { status: "cancelled" },
      });
      expect(settled.turns[0].cards[0].state).toEqual({ status: "dropped" });
    },
  );

  it("leaves the cards of an earlier question when a later one fails", () => {
    const ended = play(
      { type: "ask", question: "Move it" },
      { type: "event", event: { type: "proposal", ...MOVE } },
      { type: "event", event: { type: "done", messages: [] } },
      { type: "ask", question: "And log a call" },
      { type: "fail", kind: "failed" },
    );
    expect(ended.turns[0].cards[0].state).toEqual({ status: "pending" });
  });

  it("keeps the words a card was settled with", () => {
    const words = { title: "Move deal Acme renewal", lines: [] };
    const settled = play(
      { type: "ask", question: "Move it" },
      { type: "event", event: { type: "proposal", ...MOVE } },
      { type: "settle", id: MOVE.id, state: { status: "cancelled" }, words },
    );
    expect(settled.turns[0].cards[0].words).toEqual(words);
  });

  it("settles one card and leaves the others", () => {
    const state = play(
      { type: "ask", question: "Do both" },
      { type: "event", event: { type: "proposal", ...MOVE } },
      { type: "event", event: { type: "proposal", ...LOG } },
      { type: "settle", id: LOG.id, state: { status: "cancelled" } },
    );
    expect(state.turns[0].cards.map((c) => c.state.status)).toEqual([
      "pending",
      "cancelled",
    ]);
  });

  it("sends the kept messages and the question", () => {
    const state = play({ type: "ask", question: "First" });
    expect(outgoing(state, "First")).toEqual([
      { role: "user", content: "First" },
    ]);
  });

  it("sends each settled card's outcome as its call's result (R91)", () => {
    const settled = play(
      { type: "ask", question: "Move it and log a call" },
      { type: "event", event: { type: "proposal", ...MOVE } },
      { type: "event", event: { type: "proposal", ...LOG } },
      {
        type: "event",
        event: { type: "done", messages: keptAfterProposals() },
      },
      {
        type: "settle",
        id: MOVE.id,
        state: { status: "confirmed", result: { id: 1, stage: "negotiation" } },
      },
    );
    const sent = outgoing(settled, "Thanks");
    const results = sent.filter((m) => m.role === "tool");
    expect(results[0].content).toBe(
      'Confirmed and saved. The API answered: {"id":1,"stage":"negotiation"}',
    );
    expect(results[1].content).toBe(WAITING);
    expect(sent.at(-1)).toEqual({ role: "user", content: "Thanks" });

    const cancelled = reduce(settled, {
      type: "settle",
      id: LOG.id,
      state: { status: "cancelled" },
    });
    expect(outgoing(cancelled, "x")[3].content).toBe(
      "Cancelled by the person. Nothing changed.",
    );
    const failed = reduce(settled, {
      type: "settle",
      id: LOG.id,
      state: { status: "failed", detail: "Contact not found" },
    });
    expect(outgoing(failed, "x")[3].content).toBe(
      "The API refused it, so nothing changed: Contact not found",
    );
  });

  it("sends only the last 40 messages", () => {
    const kept: CopilotMessage[] = Array.from({ length: 45 }, (_, i) => ({
      role: i % 2 ? "assistant" : "user",
      content: `m${i}`,
    }));
    const state = { ...EMPTY, kept };
    const sent = outgoing(state, "Last");
    expect(sent).toHaveLength(40);
    expect(sent.at(-1)).toEqual({ role: "user", content: "Last" });
  });
});
