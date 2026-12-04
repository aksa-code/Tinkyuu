import type { Category, TransactionType } from "@/types/tinkyu";

export interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

export interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

export interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

export type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

export interface SpokenTransaction {
  amount?: number;
  note: string;
  type?: TransactionType;
  categoryId?: string;
}

const UNITS: Record<string, number> = {
  nol: 0,
  kosong: 0,
  satu: 1,
  dua: 2,
  tiga: 3,
  empat: 4,
  lima: 5,
  enam: 6,
  tujuh: 7,
  delapan: 8,
  sembilan: 9,
  sepuluh: 10,
  sebelas: 11,
};

const LARGE: Record<string, number> = {
  ribu: 1_000,
  juta: 1_000_000,
  miliar: 1_000_000_000,
  triliun: 1_000_000_000_000,
};

const FILLERS = new Set([
  "catat",
  "tambah",
  "transaksi",
  "pengeluaran",
  "pemasukan",
  "rupiah",
  "rp",
  "dong",
  "ya",
  "nih",
  "deh",
  "aja",
  "saja",
]);

const INCOME_WORDS = [
  "pemasukan",
  "masuk",
  "gaji",
  "bonus",
  "dapat",
  "terima",
  "transferan",
  "cashback",
  "refund",
];

const EXPENSE_WORDS = [
  "pengeluaran",
  "keluar",
  "belanja",
  "makan",
  "minum",
  "bayar",
  "beli",
  "transport",
  "bensin",
  "listrik",
  "sewa",
  "kopi",
  "jajan",
];

export function getSpeechRecognition(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const candidate = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return candidate.SpeechRecognition ?? candidate.webkitSpeechRecognition ?? null;
}

export function speechErrorMessage(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Izin mikrofon ditolak. Aktifkan izin mikrofon di browser lalu coba lagi.";
    case "no-speech":
      return "Tidak ada suara yang terdengar. Coba lagi atau isi manual.";
    case "audio-capture":
      return "Mikrofon tidak ditemukan. Periksa perangkat lalu coba lagi.";
    case "network":
      return "Koneksi bermasalah saat memproses suara. Coba lagi.";
    case "aborted":
      return "";
    default:
      return "Gagal mendengarkan suara. Coba lagi atau isi manual.";
  }
}

function normalizeTranscript(raw: string): string {
  let text = raw.toLowerCase();
  let previous = "";

  while (previous !== text) {
    previous = text;
    text = text.replace(/(\d)[.,](\d{3})(?!\d)/g, "$1$2");
  }

  text = text.replace(/(\d)(ribu|juta|miliar|triliun)\b/g, "$1 $2");
  text = text.replace(/(\d)(rb|jt|k)\b/g, "$1 $2");
  text = text.replace(/[^\p{L}\p{N}\s]/gu, " ");
  text = text.replace(/\s+/g, " ").trim();

  return text
    .replace(/\bseratus\b/g, "satu ratus")
    .replace(/\bseribu\b/g, "satu ribu")
    .replace(/\bsejuta\b/g, "satu juta")
    .replace(/\bsemiliar\b/g, "satu miliar")
    .replace(/\bsetriliun\b/g, "satu triliun")
    .replace(/\brebu\b/g, "ribu")
    .replace(/\brb\b/g, "ribu")
    .replace(/\bjt\b/g, "juta")
    .replace(/\bk\b/g, "ribu")
    .replace(/\bmilyar\b/g, "miliar")
    .replace(/\btrilyun\b/g, "triliun");
}

function isNumberToken(token: string): boolean {
  return (
    /^\d+$/.test(token) ||
    token in UNITS ||
    token === "puluh" ||
    token === "ratus" ||
    token === "belas" ||
    token in LARGE
  );
}

function parseBase(tokens: string[]): number | null {
  let total = 0;
  let current = 0;
  let sawNumber = false;

  for (const token of tokens) {
    if (/^\d+$/.test(token)) {
      current += Number(token);
      sawNumber = true;
      continue;
    }

    const unit = UNITS[token];
    if (unit !== undefined) {
      current += unit;
      sawNumber = true;
      continue;
    }

    if (token === "puluh") {
      current = (current || 1) * 10;
      sawNumber = true;
      continue;
    }

    if (token === "ratus") {
      current = (current || 1) * 100;
      total += current;
      current = 0;
      sawNumber = true;
      continue;
    }

    if (token === "belas") {
      current += 10;
      sawNumber = true;
      continue;
    }

    return null;
  }

  return sawNumber ? total + current : null;
}

function parseNumberTokens(tokens: string[]): number | null {
  if (tokens.length === 0) return null;

  let largestIndex = -1;
  let largestValue = 0;

  for (let index = 0; index < tokens.length; index += 1) {
    const value = LARGE[tokens[index]];
    if (value !== undefined && value > largestValue) {
      largestValue = value;
      largestIndex = index;
    }
  }

  if (largestIndex === -1) return parseBase(tokens);

  const leftTokens = tokens.slice(0, largestIndex);
  const rightTokens = tokens.slice(largestIndex + 1);
  const left = leftTokens.length > 0 ? parseBase(leftTokens) : 1;
  if (left === null) return null;

  const right = rightTokens.length > 0 ? parseNumberTokens(rightTokens) : 0;
  if (right === null) return null;

  return left * largestValue + right;
}

function normalizeCategoryName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseSpokenTransaction(
  rawTranscript: string,
  categories: Category[],
  currentType: TransactionType
): SpokenTransaction {
  const text = normalizeTranscript(rawTranscript);
  const tokens = text.split(" ").filter(Boolean);

  const runs: Array<{
    value: number;
    start: number;
    end: number;
    hasMultiplier: boolean;
  }> = [];

  let index = 0;
  while (index < tokens.length) {
    if (!isNumberToken(tokens[index])) {
      index += 1;
      continue;
    }

    let end = index;
    while (end < tokens.length && isNumberToken(tokens[end])) end += 1;

    const runTokens = tokens.slice(index, end);
    const value = parseNumberTokens(runTokens);
    if (value !== null && value > 0) {
      runs.push({
        value,
        start: index,
        end,
        hasMultiplier: runTokens.some((token) => token in LARGE),
      });
    }

    index = end;
  }

  const strongRuns = runs.filter((run) => run.hasMultiplier || run.value >= 100);
  const chosen = strongRuns.sort((a, b) => b.value - a.value)[0];

  const amountIndices = new Set<number>();
  if (chosen) {
    for (let tokenIndex = chosen.start; tokenIndex < chosen.end; tokenIndex += 1) {
      amountIndices.add(tokenIndex);
    }
  }

  const note = tokens
    .filter((token, tokenIndex) => !amountIndices.has(tokenIndex) && !FILLERS.has(token))
    .join(" ")
    .trim();

  const hasIncome = INCOME_WORDS.some((word) => text.includes(word));
  const hasExpense = EXPENSE_WORDS.some((word) => text.includes(word));

  let nextType: TransactionType | undefined;
  if (hasIncome && !hasExpense) nextType = "income";
  else if (hasExpense && !hasIncome) nextType = "expense";
  else if (text.includes("pemasukan")) nextType = "income";
  else if (text.includes("pengeluaran")) nextType = "expense";

  const effectiveType = nextType ?? currentType;
  let categoryId: string | undefined;

  if (effectiveType === "expense" || effectiveType === "income") {
    const candidates = categories.filter((category) => category.kind === effectiveType);
    const matched = candidates
      .filter((category) => {
        const normalizedName = normalizeCategoryName(category.name);
        return normalizedName.length > 0 && text.includes(normalizedName);
      })
      .sort((a, b) => b.name.length - a.name.length)[0];

    categoryId = matched?.id;
  }

  return {
    amount: chosen?.value,
    note,
    type: nextType,
    categoryId,
  };
}
