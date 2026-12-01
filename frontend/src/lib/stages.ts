import type { ContactStatus, Stage } from "../api/types";

export interface StageInfo {
  key: Stage;
  label: string;
  probability: number;
  /** Solid fill (column headers, chart marks). */
  color: string;
  /** Text on the solid fill. */
  onColor: string;
  /** Tint for tags. */
  tint: string;
  /** Readable text on the tint. */
  text: string;
}

/** The colors of a stage, as references to its tokens in global.css. */
const stageColors = (key: Stage) => ({
  color: `var(--stage-${key})`,
  onColor: `var(--stage-${key}-on)`,
  tint: `var(--stage-${key}-tint)`,
  text: `var(--stage-${key}-text)`,
});

// Spec concern 2: Raspberry is kept for late and overdue only.
export const STAGES: StageInfo[] = [
  { key: "new", label: "New", probability: 10, ...stageColors("new") },
  {
    key: "qualified",
    label: "Qualified",
    probability: 25,
    ...stageColors("qualified"),
  },
  {
    key: "proposal",
    label: "Proposal",
    probability: 50,
    ...stageColors("proposal"),
  },
  {
    key: "negotiation",
    label: "Negotiation",
    probability: 75,
    ...stageColors("negotiation"),
  },
  { key: "won", label: "Won", probability: 100, ...stageColors("won") },
  { key: "lost", label: "Lost", probability: 0, ...stageColors("lost") },
];

export const OPEN_STAGES: Stage[] = [
  "new",
  "qualified",
  "proposal",
  "negotiation",
];

export const stageInfo = (stage: Stage): StageInfo =>
  STAGES.find((s) => s.key === stage)!;
export const stageLabel = (stage: Stage): string => stageInfo(stage).label;
export const isOpen = (stage: Stage): boolean => OPEN_STAGES.includes(stage);

const statusColors = (key: ContactStatus) => ({
  tint: `var(--status-${key}-tint)`,
  text: `var(--status-${key}-text)`,
});

export const STATUSES: {
  key: ContactStatus;
  label: string;
  tint: string;
  text: string;
}[] = [
  { key: "lead", label: "Lead", ...statusColors("lead") },
  { key: "qualified", label: "Qualified", ...statusColors("qualified") },
  { key: "customer", label: "Customer", ...statusColors("customer") },
];

export const statusInfo = (status: ContactStatus) =>
  STATUSES.find((s) => s.key === status)!;
