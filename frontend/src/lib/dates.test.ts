import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatDue,
  formatLongDay,
  formatWhen,
  localDateTimeInput,
  todayISO,
} from "./dates";

describe("todayISO", () => {
  it("uses the local date, not UTC", () => {
    expect(todayISO(new Date(2026, 10, 27, 23, 30))).toBe("2026-11-27");
    expect(todayISO(new Date(2026, 0, 5, 0, 10))).toBe("2026-01-05");
  });
});

describe("formatDate", () => {
  it("shows day, short month and year", () => {
    expect(formatDate("2026-11-27")).toBe("27 Nov 2026");
  });
  it("shows a dash for no date", () => {
    expect(formatDate(null)).toBe("—");
  });
});

describe("formatWhen", () => {
  const today = "2026-11-27";
  it("says Today for today", () => {
    expect(formatWhen("2026-11-27T10:12:00", today)).toBe("Today, 10:12");
  });
  it("says Yesterday for yesterday", () => {
    expect(formatWhen("2026-11-26T16:05:00", today)).toBe("Yesterday, 16:05");
  });
  it("shows the year, in the same year too", () => {
    expect(formatWhen("2026-11-25T11:40:00", today)).toBe("25 Nov 2026, 11:40");
    expect(formatWhen("2025-12-02T09:05:00", today)).toBe("2 Dec 2025, 09:05");
  });
});

describe("formatDue", () => {
  it("says Today for today and the full date otherwise", () => {
    expect(formatDue("2026-11-27", "2026-11-27")).toBe("Today");
    expect(formatDue("2026-12-02", "2026-11-27")).toBe("2 Dec 2026");
    expect(formatDue("2027-01-04", "2026-11-27")).toBe("4 Jan 2027");
  });
});

describe("formatLongDay", () => {
  it("shows the weekday and the full date", () => {
    expect(formatLongDay("2026-12-02")).toBe("Wednesday 2 Dec 2026");
  });
});

describe("localDateTimeInput", () => {
  it("formats a date for a datetime-local input", () => {
    expect(localDateTimeInput(new Date(2026, 10, 27, 9, 5))).toBe(
      "2026-11-27T09:05",
    );
  });
});
