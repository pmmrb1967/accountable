import {
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  type DragMoveEvent,
  DragOverlay,
  type DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { Plus } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { useDeals, useMoveDeal } from "../api/hooks";
import type { Deal, Stage } from "../api/types";
import { LateTag, LoadError, Loading } from "../components/bits";
import { DealEditor } from "../components/Editors";
import { formatDate, todayISO } from "../lib/dates";
import {
  type Board,
  boardTotals,
  buildBoard,
  columnTotals,
  moveOnBoard,
  neighbours,
  putBack,
} from "../lib/deals";
import { formatMoney, formatMoneyCompact } from "../lib/money";
import { STAGES, type StageInfo, isOpen, stageLabel } from "../lib/stages";

const COLUMN_PREFIX = "column-";
const columnId = (stage: Stage) => `${COLUMN_PREFIX}${stage}`;

/** Where a drop would land: the column under the pointer, and the place among
 * that column's other cards, from where the middle of the dragged card is. */
interface DropTarget {
  stage: Stage;
  index: number;
}

function dropTarget(
  overId: string | number,
  activeId: number,
  middleY: number,
): DropTarget {
  const stage = String(overId).slice(COLUMN_PREFIX.length) as Stage;
  const cards = document.querySelectorAll<HTMLElement>(
    `section.column[data-stage="${stage}"] .card`,
  );
  let index = 0;
  cards.forEach((el) => {
    if (Number(el.dataset.dealId) === activeId) return;
    const r = el.getBoundingClientRect();
    if (r.top + r.height / 2 < middleY) index += 1;
  });
  return { stage, index };
}

// The pointer first; the keyboard has no pointer, so fall back to overlap.
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  return hits.length > 0 ? hits : rectIntersection(args);
};

function CardBody({ deal }: { deal: Deal }) {
  const stage = STAGES.find((s) => s.key === deal.stage)!;
  return (
    <>
      <Link
        className="card-name"
        to={`/deals/${deal.id}`}
        onClick={(e) => e.stopPropagation()}
      >
        {deal.name}
      </Link>
      <div className="card-org">
        {deal.organization_name ?? "No organization"}
      </div>
      {isOpen(deal.stage) && (
        <div className="meter" aria-hidden>
          <i
            style={{ width: `${deal.probability}%`, background: stage.color }}
          />
        </div>
      )}
      <div className="card-foot">
        <span className="num card-value">{formatMoney(deal.value)}</span>
        {isOpen(deal.stage) && (
          <span className="num card-prob">{deal.probability}%</span>
        )}
      </div>
      <div className="card-date">
        {deal.is_late && <LateTag />}
        <span>
          {isOpen(deal.stage) ? "Expected" : "Closed"}{" "}
          {formatDate(deal.close_date)}
        </span>
      </div>
    </>
  );
}

function DealCard({ deal }: { deal: Deal }) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: deal.id,
  });
  return (
    // dnd-kit's spread props make the card a button; spelling out the role and
    // the key handler lets the accessibility lint see it.
    <div
      ref={setNodeRef}
      className={`card${deal.is_late ? " late" : ""}${isDragging ? " dragging" : ""}`}
      data-deal-id={deal.id}
      aria-label={deal.name}
      onClick={() => navigate(`/deals/${deal.id}`)}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => listeners?.onKeyDown?.(event)}
    >
      <CardBody deal={deal} />
    </div>
  );
}

function Column({
  stage,
  deals,
  activeId,
  dropAt,
  onAdd,
}: {
  stage: StageInfo;
  deals: Deal[];
  activeId: number | null;
  dropAt: number | null;
  onAdd: (s: Stage) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: columnId(stage.key) });
  const totals = columnTotals(deals);
  const others = deals.filter((d) => d.id !== activeId);
  const line = <div className="drop-line" aria-hidden />;
  return (
    <section
      ref={setNodeRef}
      className={`column${isOver ? " over" : ""}`}
      aria-label={`${stage.label} column`}
      data-stage={stage.key}
    >
      <header
        className="column-head"
        style={{ background: stage.color, color: stage.onColor }}
      >
        <div className="column-title">
          <h2>{stage.label}</h2>
          <span className="num">
            {totals.count === 1 ? "1 deal" : `${totals.count} deals`}
          </span>
        </div>
        <div className="column-value num" data-testid={`value-${stage.key}`}>
          {formatMoneyCompact(totals.value)}
        </div>
        <div
          className="column-expected num"
          data-testid={`expected-${stage.key}`}
        >
          {formatMoneyCompact(totals.expected)} expected
        </div>
      </header>
      <div className="column-cards">
        {deals.map((d) => (
          <Fragment key={d.id}>
            {dropAt !== null && others.indexOf(d) === dropAt && line}
            <DealCard deal={d} />
          </Fragment>
        ))}
        {dropAt !== null && dropAt >= others.length && line}
      </div>
      <button
        type="button"
        className="add-card"
        onClick={() => onAdd(stage.key)}
      >
        <Plus size={14} aria-hidden />
        Add deal
        <span className="sr-only"> in {stage.label}</span>
      </button>
    </section>
  );
}

export function Pipeline() {
  const { data, error, isPending } = useDeals();
  const move = useMoveDeal();
  const [board, setBoard] = useState<Board | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [target, setTarget] = useState<DropTarget | null>(null);
  const [addingTo, setAddingTo] = useState<Stage | null>(null);
  const today = todayISO();

  // Follow the server's data when it changes, but not in the middle of a drag or while a
  // move is still saving. Ending a drag alone must not rebuild the board, and nor must
  // data fetched after one move but before the next one saved, or a card would jump
  // back until the server replies (R40).
  const synced = useRef<typeof data>(undefined);
  const latest = useRef<typeof data>(undefined);
  const saving = useRef(0);
  useEffect(() => {
    latest.current = data;
  }, [data]);
  useEffect(() => {
    if (
      data &&
      activeId === null &&
      saving.current === 0 &&
      data !== synced.current
    ) {
      synced.current = data;
      setBoard(buildBoard(data));
    }
  }, [data, activeId]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const totals = useMemo(
    () => boardTotals(board ? Object.values(board).flat() : []),
    [board],
  );
  const active =
    board && activeId !== null
      ? Object.values(board)
          .flat()
          .find((d) => d.id === activeId)
      : undefined;

  if (isPending || (!board && !error)) return <Loading />;
  if (error) return <LoadError error={error} />;
  if (!board) return null;

  const onDragStart = ({ active }: DragStartEvent) =>
    setActiveId(Number(active.id));

  const onDragMove = ({ active, over }: DragMoveEvent) => {
    const rect = active.rect.current.translated;
    if (!over || !rect) return setTarget(null);
    const next = dropTarget(
      over.id,
      Number(active.id),
      rect.top + rect.height / 2,
    );
    setTarget((t) =>
      t && t.stage === next.stage && t.index === next.index ? t : next,
    );
  };

  const finish = () => {
    setActiveId(null);
    setTarget(null);
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const rect = active.rect.current.translated;
    finish();
    if (!over || !rect) return;
    const id = Number(active.id);
    const { stage, index } = dropTarget(
      over.id,
      id,
      rect.top + rect.height / 2,
    );
    const before = board;
    const original = Object.values(before)
      .flat()
      .find((d) => d.id === id)!;
    const originalIndex = before[original.stage].findIndex((d) => d.id === id);
    if (original.stage === stage && originalIndex === index) return;
    const after = moveOnBoard(before, id, stage, index, today);
    setBoard(after);
    saving.current += 1;
    // A promise per move, so each move gets its own message even when several are in flight.
    move
      .mutateAsync({ id, stage, ...neighbours(after[stage], id) })
      .then(() => {
        if (original.stage !== stage)
          toast.success(`${original.name} moved to ${stageLabel(stage)}`);
      })
      .catch((e: Error) => {
        // Put back only this card, so another move still saving stays where it was dropped.
        setBoard((b) => (b ? putBack(b, original, originalIndex) : b));
        toast.error(`Couldn't move ${original.name}: ${e.message}`);
      })
      .finally(() => {
        saving.current -= 1;
        // Data already here may predate this move; the refetch every save starts
        // brings the board up to date.
        if (saving.current === 0) synced.current = latest.current;
      });
  };

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Pipeline</h1>
        <div className="figures" aria-label="Open deals">
          <div>
            <div className="figure-label">Open deals</div>
            <div className="figure-value" data-testid="board-count">
              {totals.count}
            </div>
          </div>
          <div>
            <div className="figure-label">Open value</div>
            <div className="figure-value" data-testid="board-value">
              {formatMoney(totals.value)}
            </div>
          </div>
          <div>
            <div className="figure-label">Expected revenue</div>
            <div className="figure-value" data-testid="board-expected">
              {formatMoney(totals.expected)}
            </div>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setAddingTo("new")}
        >
          <Plus size={16} aria-hidden />
          Add deal
        </button>
      </div>
      <DndContext
        sensors={sensors}
        collisionDetection={collision}
        // Scroll only when the pointer is close to the edge, so starting to drag
        // a card low on the screen doesn't move the page.
        autoScroll={{ threshold: { x: 0.1, y: 0.1 } }}
        onDragStart={onDragStart}
        onDragMove={onDragMove}
        onDragEnd={onDragEnd}
        onDragCancel={finish}
      >
        <div className="board">
          {STAGES.map((s) => (
            <Column
              key={s.key}
              stage={s}
              deals={board[s.key]}
              activeId={activeId}
              dropAt={target?.stage === s.key ? target.index : null}
              onAdd={setAddingTo}
            />
          ))}
        </div>
        {/* No drop animation: the card is already in its new place when it is dropped,
            and an animation towards that place could leave the copy stuck on top. */}
        <DragOverlay dropAnimation={null}>
          {active ? (
            <article
              className={`card overlay-card${active.is_late ? " late" : ""}`}
              aria-hidden
            >
              <CardBody deal={active} />
            </article>
          ) : null}
        </DragOverlay>
      </DndContext>
      <DealEditor
        open={addingTo !== null}
        defaultStage={addingTo ?? "new"}
        onClose={() => setAddingTo(null)}
      />
    </>
  );
}
