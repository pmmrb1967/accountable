import { describe, expect, it } from "vitest";
import { formatMoney, formatMoneyCompact } from "./money";

describe("formatMoney", () => {
  it("shows whole dollars with the currency", () => {
    expect(formatMoney(12500)).toBe("$12,500 USD");
  });
  it("shows zero", () => {
    expect(formatMoney(0)).toBe("$0 USD");
  });
  it("rounds to whole dollars", () => {
    expect(formatMoney(6850.5)).toBe("$6,851 USD");
  });
});

describe("formatMoneyCompact", () => {
  it("uses K for thousands", () => {
    expect(formatMoneyCompact(68500)).toBe("$68.5K USD");
    expect(formatMoneyCompact(156000)).toBe("$156K USD");
  });
  it("uses M for millions", () => {
    expect(formatMoneyCompact(1200000)).toBe("$1.2M USD");
    expect(formatMoneyCompact(1359000)).toBe("$1.36M USD");
  });
  it("leaves small amounts whole", () => {
    expect(formatMoneyCompact(950)).toBe("$950 USD");
  });
  it("keeps the zeros of round amounts", () => {
    expect(formatMoneyCompact(100_000)).toBe("$100K USD");
    expect(formatMoneyCompact(10_000)).toBe("$10K USD");
    expect(formatMoneyCompact(20_000_000)).toBe("$20M USD");
  });
});
