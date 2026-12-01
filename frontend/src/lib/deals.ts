import type { Deal, Stage } from "../api/types";
import { OPEN_STAGES, STAGES, isOpen, stageInfo } from "./stages";

export type Board = Record<Stage, Deal[]>;
export interface Totals {
  count: number;
  value: number;
  expected: number;
}

/** Value x probability / 100, rounded half up (R36, same as the backend). */
export function expectedRevenue(value: number, probability: number): number {
  return Math.floor((value * probability + 50) / 100);
}

/** Open and the close date is before today (R35, same as the backend). */
export function isLate(
  stage: Stage,
  closeDate: string | null,
  today: string,
): boolean {
  return isOpen(stage) && closeDate !== null && closeDate < today;
}

export function columnTotals(deals: Deal[]): Totals {
  return deals.reduce(
    (t, d) => ({
      count: t.count + 1,
      value: t.value + d.value,
      expected: t.expected + d.expected_revenue,
    }),
    { count: 0, value: 0, expected: 0 },
  );
}

export function boardTotals(deals: Deal[]): Totals {
  return columnTotals(deals.filter((d) => OPEN_STAGES.includes(d.stage)));
}

export function buildBoard(deals: Deal[]): Board {
  const board = Object.fromEntries(
    STAGES.map((s) => [s.key, [] as Deal[]]),
  ) as Board;
  for (const d of [...deals].sort(
    (a, b) => a.position - b.position || a.id - b.id,
  ))
    board[d.stage].push(d);
  return board;
}

/** The board after dropping a deal into `stage` at `index`, with the stage rules applied
 * (R33, R34), so totals change before the server replies (R40). */
export function moveOnBoard(
  board: Board,
  dealId: number,
  stage: Stage,
  index: number,
  today: string,
): Board {
  const next = Object.fromEntries(
    Object.entries(board).map(([k, list]) => [
      k,
      list.filter((d) => d.id !== dealId),
    ]),
  ) as Board;
  const original = Object.values(board)
    .flat()
    .find((d) => d.id === dealId);
  if (!original) return board;
  let moved = original;
  if (stage !== original.stage) {
    const probability = stageInfo(stage).probability;
    const closeDate =
      stage === "won" || stage === "lost" ? today : original.close_date;
    moved = {
      ...original,
      stage,
      probability,
      close_date: closeDate,
      expected_revenue: expectedRevenue(original.value, probability),
      is_late: isLate(stage, closeDate, today),
    };
  }
  const column = [...next[stage]];
  column.splice(Math.max(0, Math.min(index, column.length)), 0, moved);
  next[stage] = column;
  return next;
}

/** The cards above and below a deal in its column, for the move request. */
export function neighbours(
  column: Deal[],
  dealId: number,
): { before_id: number | null; after_id: number | null } {
  const i = column.findIndex((d) => d.id === dealId);
  return {
    before_id: i > 0 ? column[i - 1].id : null,
    after_id: i >= 0 && i < column.length - 1 ? column[i + 1].id : null,
  };
}

/** The board with one card put back where it was before a move that failed, leaving
 * every other card as it is now, so a later move still in flight isn't undone (R40). */
export function putBack(board: Board, original: Deal, index: number): Board {
  const next = Object.fromEntries(
    Object.entries(board).map(([k, list]) => [
      k,
      list.filter((d) => d.id !== original.id),
    ]),
  ) as Board;
  const column = [...next[original.stage]];
  column.splice(Math.max(0, Math.min(index, column.length)), 0, original);
  next[original.stage] = column;
  return next;
}
