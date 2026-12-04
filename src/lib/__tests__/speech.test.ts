import { describe, expect, it } from "vitest";
import { parseSpokenTransaction, speechErrorMessage } from "../speech";
import type { Category } from "../../types/tinkyu";

function makeCategory(overrides: Partial<Category> & { id: string; name: string }): Category {
  return {
    workspace_id: "workspace",
    kind: "expense",
    icon: "other",
    color: "#15803D",
    monthly_limit: 0,
    sort_order: 0,
    created_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

const categories = [
  makeCategory({ id: "makan", name: "Makan" }),
  makeCategory({ id: "transport", name: "Transportasi" }),
  makeCategory({ id: "gaji", name: "Gaji", kind: "income" }),
];

describe("parseSpokenTransaction", () => {
  it("reads an expense amount and note", () => {
    const result = parseSpokenTransaction("makan siang lima puluh ribu", categories, "expense");

    expect(result.amount).toBe(50_000);
    expect(result.note).toBe("makan siang");
    expect(result.type).toBe("expense");
    expect(result.categoryId).toBe("makan");
  });

  it("reads a jumbo amount with two multipliers", () => {
    const result = parseSpokenTransaction("satu juta lima ratus ribu", [], "expense");

    expect(result.amount).toBe(1_500_000);
  });

  it("reads seratus as one hundred", () => {
    expect(parseSpokenTransaction("seratus lima puluh ribu", [], "expense").amount).toBe(150_000);
  });

  it("switches to income when the phrase names income", () => {
    const result = parseSpokenTransaction("terima gaji dua juta", categories, "expense");

    expect(result.amount).toBe(2_000_000);
    expect(result.type).toBe("income");
    expect(result.categoryId).toBe("gaji");
  });

  it("leaves the type undefined when the phrase is neutral", () => {
    const result = parseSpokenTransaction("transfer lima ratus ribu", categories, "expense");

    expect(result.amount).toBe(500_000);
    expect(result.type).toBeUndefined();
    expect(result.note).toBe("transfer");
  });

  it("returns no amount when there is no number", () => {
    const result = parseSpokenTransaction("makan siang", categories, "expense");

    expect(result.amount).toBeUndefined();
    expect(result.note).toBe("makan siang");
  });

  it("does not pick a small number as the amount", () => {
    const result = parseSpokenTransaction("beli 2 kopi lima puluh ribu", [], "expense");

    expect(result.amount).toBe(50_000);
  });
});

describe("speechErrorMessage", () => {
  it("maps permission errors to a helpful message", () => {
    expect(speechErrorMessage("not-allowed")).toContain("Izin mikrofon");
  });

  it("stays silent for an aborted recognition", () => {
    expect(speechErrorMessage("aborted")).toBe("");
  });
});
