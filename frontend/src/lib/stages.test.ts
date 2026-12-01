import { describe, expect, it } from "vitest";
import { isOpen, stageInfo, stageLabel, statusInfo } from "./stages";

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
});
