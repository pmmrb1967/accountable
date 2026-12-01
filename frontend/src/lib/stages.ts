import type { ContactStatus, Stage } from "../api/types";

export interface StageInfo {
  key: Stage;
  label: string;
  probability: number;
  /** Solid fill (column headers, chart marks). */
  color: string;
  /** Text on the solid fill. */
  onColor: string;
  /** Light tint for tags. */
  tint: string;
  /** Readable text on the tint. */
  text: string;
}

// Spec concern 2: Raspberry is kept for late and overdue only.
export const STAGES: StageInfo[] = [
  {
    key: "new",
    label: "New",
    probability: 10,
    color: "#118AB2",
    onColor: "#FFFFFF",
    tint: "#E3F1F6",
    text: "#0B5E79",
  },
  {
    key: "qualified",
    label: "Qualified",
    probability: 25,
    color: "#FFC145",
    onColor: "#073B4C",
    tint: "#FFF4DC",
    text: "#7A5000",
  },
  {
    key: "proposal",
    label: "Proposal",
    probability: 50,
    color: "#F78C6B",
    onColor: "#073B4C",
    tint: "#FDEBE5",
    text: "#9A3A1B",
  },
  {
    key: "negotiation",
    label: "Negotiation",
    probability: 75,
    color: "#073B4C",
    onColor: "#FFFFFF",
    tint: "#E1E8EA",
    text: "#073B4C",
  },
  {
    key: "won",
    label: "Won",
    probability: 100,
    color: "#06D6A0",
    onColor: "#073B4C",
    tint: "#DDF8F0",
    text: "#03684E",
  },
  {
    key: "lost",
    label: "Lost",
    probability: 0,
    color: "#DCE3E5",
    onColor: "#073B4C",
    tint: "#ECEFF0",
    text: "#4F6A74",
  },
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

export const STATUSES: {
  key: ContactStatus;
  label: string;
  tint: string;
  text: string;
}[] = [
  { key: "lead", label: "Lead", tint: "#FFF4DC", text: "#7A5000" },
  { key: "qualified", label: "Qualified", tint: "#E3F1F6", text: "#0B5E79" },
  { key: "customer", label: "Customer", tint: "#DDF8F0", text: "#03684E" },
];

export const statusInfo = (status: ContactStatus) =>
  STATUSES.find((s) => s.key === status)!;
