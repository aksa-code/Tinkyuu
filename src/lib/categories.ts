import type { Category, CategoryIconKey, CategoryKind } from "@/types/tinkyu";

export interface CategoryIconOption {
  key: CategoryIconKey;
  label: string;
}

export const CATEGORY_ICON_OPTIONS: CategoryIconOption[] = [
  { key: "food", label: "Makan" },
  { key: "transport", label: "Transport" },
  { key: "shopping", label: "Belanja" },
  { key: "bills", label: "Tagihan" },
  { key: "entertainment", label: "Hiburan" },
  { key: "health", label: "Kesehatan" },
  { key: "home", label: "Rumah" },
  { key: "education", label: "Pendidikan" },
  { key: "gift", label: "Hadiah" },
  { key: "savings", label: "Tabungan" },
  { key: "debt", label: "Cicilan" },
  { key: "work", label: "Kerja" },
  { key: "other", label: "Lainnya" },
];

export const CATEGORY_ICON_KEYS: CategoryIconKey[] = CATEGORY_ICON_OPTIONS.map(
  (option) => option.key
);

export const CATEGORY_COLOR_OPTIONS = [
  "#15803D",
  "#65A30D",
  "#0D9488",
  "#0284C7",
  "#CA8A04",
  "#DC2626",
  "#64748B",
];

export interface CategoryPreset {
  name: string;
  icon: CategoryIconKey;
  color: string;
}

export const CATEGORY_PRESETS: Record<CategoryKind, CategoryPreset[]> = {
  expense: [
    { name: "Makan & Minum", icon: "food", color: "#15803D" },
    { name: "Transportasi", icon: "transport", color: "#65A30D" },
    { name: "Belanja Harian", icon: "shopping", color: "#0D9488" },
    { name: "Tagihan & Rumah", icon: "bills", color: "#0284C7" },
    { name: "Hiburan", icon: "entertainment", color: "#CA8A04" },
    { name: "Kesehatan", icon: "health", color: "#DC2626" },
    { name: "Pendidikan", icon: "education", color: "#0284C7" },
    { name: "Cicilan & Utang", icon: "debt", color: "#DC2626" },
    { name: "Hadiah & Donasi", icon: "gift", color: "#CA8A04" },
    { name: "Tabungan Bersama", icon: "savings", color: "#15803D" },
  ],
  income: [
    { name: "Gaji", icon: "work", color: "#15803D" },
    { name: "Bonus", icon: "gift", color: "#65A30D" },
    { name: "Freelance", icon: "work", color: "#0D9488" },
    { name: "Investasi", icon: "savings", color: "#0284C7" },
    { name: "THR", icon: "gift", color: "#CA8A04" },
    { name: "Pemasukan Lain", icon: "other", color: "#64748B" },
  ],
};

const DEFAULT_CATEGORY_NAMES: Record<CategoryKind, Set<string>> = {
  expense: new Set([
    "makan & minum",
    "transportasi",
    "belanja",
    "tagihan & rumah",
    "hiburan",
    "lainnya",
  ]),
  income: new Set(["gaji", "bonus", "lainnya"]),
};

export function isDefaultCategory(category: Pick<Category, "kind" | "name">) {
  return DEFAULT_CATEGORY_NAMES[category.kind].has(category.name.trim().toLowerCase());
}
