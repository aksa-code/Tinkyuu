"use client";

import { CategoryGlyph } from "@/components/Icons";
import { CATEGORY_PRESETS, type CategoryPreset } from "@/lib/categories";
import type { Category, CategoryKind } from "@/types/tinkyu";

interface CategoryPresetChipsProps {
  kind: CategoryKind;
  categories: Category[];
  onPick: (preset: CategoryPreset) => void;
}

export function CategoryPresetChips({ kind, categories, onPick }: CategoryPresetChipsProps) {
  const existingNames = new Set(
    categories
      .filter((category) => category.kind === kind)
      .map((category) => category.name.trim().toLowerCase())
  );
  const presets = CATEGORY_PRESETS[kind].filter(
    (preset) => !existingNames.has(preset.name.toLowerCase())
  );

  if (presets.length === 0) {
    return (
      <p className="text-xs text-[var(--text-muted)]">
        Semua pilihan umum untuk {kind === "income" ? "pemasukan" : "pengeluaran"} sudah ada. Tulis
        nama sendiri di bawah.
      </p>
    );
  }

  return (
    <div>
      <p className="text-xs font-medium text-[var(--text-secondary)]">
        Pilihan cepat, atau tulis nama sendiri
      </p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {presets.map((preset) => (
          <button
            key={preset.name}
            type="button"
            onClick={() => onPick(preset)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <CategoryGlyph icon={preset.icon} className="h-4 w-4 shrink-0" />
            <span>{preset.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
