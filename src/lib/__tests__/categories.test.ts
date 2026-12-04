import { describe, expect, it } from "vitest";
import {
  CATEGORY_COLOR_OPTIONS,
  CATEGORY_ICON_KEYS,
  CATEGORY_PRESETS,
  isDefaultCategory,
} from "../categories";

describe("category presets", () => {
  it("uses only icons that the API accepts", () => {
    const allowed = new Set(CATEGORY_ICON_KEYS);
    for (const preset of [...CATEGORY_PRESETS.expense, ...CATEGORY_PRESETS.income]) {
      expect(allowed.has(preset.icon)).toBe(true);
    }
  });

  it("keeps preset names unique per kind", () => {
    for (const presets of [CATEGORY_PRESETS.expense, CATEGORY_PRESETS.income]) {
      const names = presets.map((preset) => preset.name.toLowerCase());
      expect(new Set(names).size).toBe(names.length);
    }
  });

  it("uses valid hex colors from the provided palette", () => {
    const palette = new Set(CATEGORY_COLOR_OPTIONS.map((color) => color.toUpperCase()));
    for (const preset of [...CATEGORY_PRESETS.expense, ...CATEGORY_PRESETS.income]) {
      expect(preset.color).toMatch(/^#[0-9A-F]{6}$/i);
      expect(palette.has(preset.color.toUpperCase())).toBe(true);
    }
  });
});

describe("isDefaultCategory", () => {
  it("protects the original seeded category names", () => {
    expect(isDefaultCategory({ kind: "expense", name: "Makan & Minum" })).toBe(true);
    expect(isDefaultCategory({ kind: "expense", name: "Belanja" })).toBe(true);
    expect(isDefaultCategory({ kind: "income", name: "Gaji" })).toBe(true);
    expect(isDefaultCategory({ kind: "income", name: "Lainnya" })).toBe(true);
  });

  it("does not protect preset categories the user added", () => {
    expect(isDefaultCategory({ kind: "expense", name: "Belanja Harian" })).toBe(false);
    expect(isDefaultCategory({ kind: "expense", name: "Pendidikan" })).toBe(false);
    expect(isDefaultCategory({ kind: "income", name: "Freelance" })).toBe(false);
  });

  it("allows deleting custom category names", () => {
    expect(isDefaultCategory({ kind: "expense", name: "Kebutuhan Dapur" })).toBe(false);
    expect(isDefaultCategory({ kind: "income", name: "Uang Saku" })).toBe(false);
  });

  it("matches names without case or surrounding spaces", () => {
    expect(isDefaultCategory({ kind: "income", name: "  gaji " })).toBe(true);
  });
});
