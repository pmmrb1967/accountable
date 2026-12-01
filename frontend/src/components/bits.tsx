// Small display pieces shared by every screen.
import type { ContactStatus, Stage } from "../api/types";
import { formatMoney, formatMoneyCompact } from "../lib/money";
import { stageInfo, statusInfo } from "../lib/stages";

export function Money({
  value,
  compact = false,
}: {
  value: number;
  compact?: boolean;
}) {
  return (
    <span className="num">
      {compact ? formatMoneyCompact(value) : formatMoney(value)}
    </span>
  );
}

export function StageTag({ stage }: { stage: Stage }) {
  const s = stageInfo(stage);
  return (
    <span className="tag" style={{ background: s.tint, color: s.text }}>
      <span
        className="tag-dot"
        style={{
          background: s.key === "lost" ? "var(--stage-lost-dot)" : s.color,
        }}
      />
      {s.label}
    </span>
  );
}

export function StatusTag({ status }: { status: ContactStatus }) {
  const s = statusInfo(status);
  return (
    <span className="tag" style={{ background: s.tint, color: s.text }}>
      {s.label}
    </span>
  );
}

export function LateTag() {
  return <span className="late-tag">Late</span>;
}

export function Loading() {
  return <p className="loading">Loading…</p>;
}

export function LoadError({ error }: { error: Error }) {
  return <p className="load-error">Couldn't load this page: {error.message}</p>;
}
