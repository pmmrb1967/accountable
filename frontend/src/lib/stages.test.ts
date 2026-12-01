import { describe, expect, it } from "vitest";
import {
  STAGES,
  STATUSES,
  isOpen,
  stageInfo,
  stageLabel,
  statusInfo,
} from "./stages";

describe("stages", () => {
  it("names each stage and gives its default odds", () => {
    expect(stageLabel("negotiation")).toBe("Negotiation");
    expect(stageInfo("proposal").probability).toBe(50);
    expect(stageInfo("won").probability).toBe(100);
  });

  it("counts only the four pipeline stages as open", () => {
    expect(
      (["new", "qualified", "proposal", "negotiation"] as const).every(isOpen),
    ).toBe(true);
    expect(isOpen("won")).toBe(false);
    expect(isOpen("lost")).toBe(false);
  });

  it("names each contact status", () => {
    expect(statusInfo("lead").label).toBe("Lead");
    expect(statusInfo("customer").label).toBe("Customer");
  });

  it("takes every stage and status color from a token, so it follows the mode", () => {
    const colors = [
      ...STAGES.flatMap((s) => [s.color, s.onColor, s.tint, s.text]),
      ...STATUSES.flatMap((s) => [s.tint, s.text]),
    ];
    colors.forEach((c) =>
      expect(c).toMatch(/^var\(--(stage|status)-[a-z-]+\)$/),
    );
    expect(stageInfo("new").color).toBe("var(--stage-new)");
    expect(statusInfo("lead").text).toBe("var(--status-lead-text)");
  });
});
