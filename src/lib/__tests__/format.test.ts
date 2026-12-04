import { describe, expect, it } from "vitest";
import {
  formatIDR,
  formatSignedIDR,
  getBudgetCycle,
  getTodayISO,
  isDateInRange,
  sanitizeAmountInput,
} from "../format";

describe("formatIDR", () => {
  it("rounds and groups rupiah", () => {
    expect(formatIDR(1_234_567)).toMatch(/^Rp\s?1\.234\.567$/);
    expect(formatIDR(999.6)).toMatch(/^Rp\s?1\.000$/);
  });
});

describe("formatSignedIDR", () => {
  it("prefixes income and expense, and leaves transfer unsigned", () => {
    expect(formatSignedIDR(50_000, "income")).toMatch(/^\+ Rp\s?50\.000$/);
    expect(formatSignedIDR(-50_000, "expense")).toMatch(/^- Rp\s?50\.000$/);
    expect(formatSignedIDR(50_000, "transfer")).toMatch(/^Rp\s?50\.000$/);
  });
});

describe("sanitizeAmountInput", () => {
  it("keeps digits only", () => {
    expect(sanitizeAmountInput("Rp 12.345")).toBe(12_345);
    expect(sanitizeAmountInput("abc")).toBe(0);
    expect(sanitizeAmountInput("007")).toBe(7);
    expect(sanitizeAmountInput("")).toBe(0);
  });
});

describe("getBudgetCycle", () => {
  it("uses the calendar month when the cycle starts on day 1", () => {
    const cycle = getBudgetCycle(1, 0, new Date(2026, 0, 15));

    expect(cycle).toMatchObject({
      key: "2026-01",
      startDate: "2026-01-01",
      endDate: "2026-01-31",
    });
  });

  it("starts the cycle in the previous month when today is before the start day", () => {
    const cycle = getBudgetCycle(25, 0, new Date(2026, 0, 10));

    expect(cycle).toMatchObject({
      startDate: "2025-12-25",
      endDate: "2026-01-24",
    });
  });

  it("starts the current cycle when today is on or after the start day", () => {
    const cycle = getBudgetCycle(25, 0, new Date(2026, 0, 25));

    expect(cycle).toMatchObject({
      startDate: "2026-01-25",
      endDate: "2026-02-24",
    });
  });

  it("moves back one cycle with a negative offset", () => {
    const cycle = getBudgetCycle(25, -1, new Date(2026, 0, 25));

    expect(cycle).toMatchObject({
      startDate: "2025-12-25",
      endDate: "2026-01-24",
    });
  });

  it("clamps the start day into 1 to 28", () => {
    expect(getBudgetCycle(31, 0, new Date(2026, 0, 28)).startDate).toBe("2026-01-28");
    expect(getBudgetCycle(0, 0, new Date(2026, 0, 15)).startDate).toBe("2026-01-01");
  });
});

describe("isDateInRange", () => {
  it("includes both ends", () => {
    expect(isDateInRange("2026-01-01", "2026-01-01", "2026-01-31")).toBe(true);
    expect(isDateInRange("2026-01-31", "2026-01-01", "2026-01-31")).toBe(true);
    expect(isDateInRange("2026-02-01", "2026-01-01", "2026-01-31")).toBe(false);
  });
});

describe("getTodayISO", () => {
  it("returns a zero-padded local date", () => {
    expect(getTodayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
