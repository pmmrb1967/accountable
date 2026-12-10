import { describe, expect, it } from "vitest";
import type { Deal } from "../api/types";
import {
  boardTotals,
  buildBoard,
  columnTotals,
  expectedRevenue,
  isLate,
  moveOnBoard,
  neighbours,
  putBack,
} from "./deals";
import { AUTHORED } from "../test/fixtures";

const today = "2026-11-27";

function deal(
  id: number,
  stage: Deal["stage"],
  value: number,
  extra: Partial<Deal> = {},
): Deal {
  const probability = {
    new: 10,
    qualified: 25,
    proposal: 50,
    negotiation: 75,
    won: 100,
    lost: 0,
  }[stage];
  return {
    ...AUTHORED,
    id,
    name: `Deal ${id}`,
    value,
    stage,
    probability,
    close_date: null,
    position: id,
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
    is_late: false,
    expected_revenue: Math.round((value * probability) / 100),
    ...extra,
  };
}

describe("expectedRevenue", () => {
  it("rounds half up to whole dollars", () => {
    expect(expectedRevenue(101, 50)).toBe(51);
    expect(expectedRevenue(12345, 10)).toBe(1235);
    expect(expectedRevenue(10000, 25)).toBe(2500);
  });
});

describe("isLate", () => {
  it("is late when open and the close date is before today", () => {
    expect(isLate("proposal", "2026-11-26", today)).toBe(true);
    expect(isLate("proposal", "2026-11-27", today)).toBe(false);
    expect(isLate("proposal", null, today)).toBe(false);
    expect(isLate("won", "2026-11-01", today)).toBe(false);
    expect(isLate("lost", "2026-11-01", today)).toBe(false);
  });
});

describe("totals", () => {
  const deals = [
    deal(1, "new", 10000),
    deal(2, "proposal", 20000),
    deal(3, "won", 5000),
    deal(4, "lost", 900),
  ];

  it("adds up a column", () => {
    expect(columnTotals([deals[0], deals[1]])).toEqual({
      count: 2,
      value: 30000,
      expected: 11000,
    });
  });

  it("counts only open deals on the board", () => {
    expect(boardTotals(deals)).toEqual({
      count: 2,
      value: 30000,
      expected: 11000,
    });
  });
});

describe("buildBoard", () => {
  it("groups deals by stage in position order", () => {
    const board = buildBoard([
      deal(2, "new", 1, { position: 5 }),
      deal(1, "new", 1, { position: -1 }),
      deal(3, "won", 1),
    ]);
    expect(board.new.map((d) => d.id)).toEqual([1, 2]);
    expect(board.won.map((d) => d.id)).toEqual([3]);
    expect(board.lost).toEqual([]);
  });
});

describe("moveOnBoard", () => {
  const board = buildBoard([
    deal(1, "new", 10000),
    deal(2, "proposal", 20000),
    deal(3, "proposal", 4000),
  ]);

  it("moves a card to another column at an index and applies the stage rules", () => {
    const next = moveOnBoard(board, 1, "proposal", 1, today);
    expect(next.new).toEqual([]);
    expect(next.proposal.map((d) => d.id)).toEqual([2, 1, 3]);
    const moved = next.proposal[1];
    expect(moved.stage).toBe("proposal");
    expect(moved.probability).toBe(50);
    expect(moved.expected_revenue).toBe(5000);
  });

  it("updates totals at once", () => {
    const next = moveOnBoard(board, 1, "won", 0, today);
    expect(boardTotals(Object.values(next).flat())).toEqual({
      count: 2,
      value: 24000,
      expected: 12000,
    });
    expect(next.won[0].close_date).toBe(today);
    expect(next.won[0].is_late).toBe(false);
  });

  it("reorders within a column without changing probability", () => {
    const hand = buildBoard([
      deal(2, "proposal", 1, { probability: 33 }),
      deal(3, "proposal", 1),
    ]);
    const next = moveOnBoard(hand, 2, "proposal", 1, today);
    expect(next.proposal.map((d) => d.id)).toEqual([3, 2]);
    expect(next.proposal[1].probability).toBe(33);
  });
});

describe("neighbours", () => {
  it("gives the cards above and below", () => {
    const board = buildBoard([
      deal(1, "new", 1),
      deal(2, "new", 1),
      deal(3, "new", 1),
    ]);
    expect(neighbours(board.new, 2)).toEqual({ before_id: 1, after_id: 3 });
    expect(neighbours(board.new, 1)).toEqual({ before_id: null, after_id: 2 });
    expect(neighbours(board.new, 3)).toEqual({ before_id: 2, after_id: null });
  });
});

describe("putBack", () => {
  it("returns a failed card to its old place and keeps other moves", () => {
    const board = buildBoard([
      deal(1, "new", 100),
      deal(2, "new", 200),
      deal(3, "proposal", 300),
    ]);
    const original = board.new[0];
    // Card 1 moved to Won, then card 3 moved to New, both still saving.
    let now = moveOnBoard(board, 1, "won", 0, today);
    now = moveOnBoard(now, 3, "new", 1, today);
    const after = putBack(now, original, 0);
    expect(after.new.map((d) => d.id)).toEqual([1, 2, 3]);
    expect(after.won).toEqual([]);
    expect(after.new[0]).toEqual(original);
    expect(after.proposal).toEqual([]);
  });
});
