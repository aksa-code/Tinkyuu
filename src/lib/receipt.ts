export interface ReceiptScanResult {
  merchant?: string;
  amount?: number;
  date?: string;
  note: string;
  rawText: string;
}

const TOTAL_LABEL_RE = /\b(grand\s*total|total\s*bayar|total|jumlah|tagihan|amount|bayar)\b/i;
const NON_TOTAL_RE =
  /\b(sub\s*total|subtotal|ppn|pajak|tax|diskon|discount|potongan|kembali|kembalian|tunai|cash|debit|kredit|qris|dpp|harga|qty|item)\b/i;
const DATE_LABEL_RE =
  /\b(tanggal|tgl|date|waktu|jam|time|telp|telepon|phone|hp|npwp|no\.?)\b/i;
const MERCHANT_SKIP_RE =
  /\b(struk|nota|invoice|kwitansi|receipt|jl\.?|jalan|telp|telepon|phone|npwp|tanggal|tgl|date|kasir|cashier|terima\s*kasih|thank\s*you)\b/i;
const DATE_PATTERN = /\b\d{1,4}[\/\-.]\d{1,2}[\/\-.]\d{2,4}\b/;

function normalizeText(raw: string): string {
  return raw
    .replace(/\r/g, "\n")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function parseMoneyToken(token: string): number | undefined {
  const cleaned = token.replace(/[^\d.,]/g, "");
  if (!cleaned) return undefined;

  const hasComma = cleaned.includes(",");
  const hasDot = cleaned.includes(".");
  let normalized = cleaned;

  if (hasComma && hasDot) {
    const lastComma = cleaned.lastIndexOf(",");
    const lastDot = cleaned.lastIndexOf(".");
    const decimalSeparator = lastComma > lastDot ? "," : ".";
    const thousandsSeparator = decimalSeparator === "," ? "." : ",";
    normalized = cleaned.split(thousandsSeparator).join("");
    if (decimalSeparator === ",") normalized = normalized.replace(",", ".");
  } else if (hasComma) {
    const parts = cleaned.split(",");
    normalized =
      parts[parts.length - 1].length <= 2 ? cleaned.replace(",", ".") : cleaned.replace(/,/g, "");
  } else if (hasDot) {
    const parts = cleaned.split(".");
    normalized =
      parts.length > 1 && parts[parts.length - 1].length === 3
        ? cleaned.replace(/\./g, "")
        : cleaned;
  }

  const value = Number.parseFloat(normalized);
  if (!Number.isFinite(value) || value <= 0) return undefined;
  return Math.round(value);
}

function extractNumbers(line: string): number[] {
  const matches = line.match(/\d[\d.,]*/g) ?? [];
  const values: number[] = [];
  for (const match of matches) {
    const value = parseMoneyToken(match);
    if (value !== undefined) values.push(value);
  }
  return values;
}

function totalLabelScore(line: string): number {
  if (!TOTAL_LABEL_RE.test(line) || NON_TOTAL_RE.test(line)) return 0;
  if (/grand\s*total/i.test(line)) return 4;
  if (/total\s*bayar/i.test(line)) return 3;
  if (/\btotal\b/i.test(line)) return 2;
  return 1;
}

function findTotalAmount(lines: string[]): number | undefined {
  let bestScore = 0;
  let bestAmount: number | undefined;

  for (const line of lines) {
    const score = totalLabelScore(line);
    if (score === 0) continue;
    const values = extractNumbers(line).filter((value) => value >= 100);
    if (values.length === 0) continue;
    if (score >= bestScore) {
      bestScore = score;
      bestAmount = Math.max(...values);
    }
  }

  return bestAmount;
}

function findFallbackAmount(lines: string[]): number | undefined {
  const values: number[] = [];

  for (const line of lines) {
    if (DATE_LABEL_RE.test(line) || DATE_PATTERN.test(line)) continue;
    for (const value of extractNumbers(line)) {
      if (value >= 500 && value <= 100_000_000) values.push(value);
    }
  }

  return values.length > 0 ? Math.max(...values) : undefined;
}

function findMerchant(lines: string[]): string | undefined {
  for (const line of lines.slice(0, 8)) {
    const candidate = line.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "").trim();
    if (candidate.length < 3 || candidate.length > 48) continue;
    if (MERCHANT_SKIP_RE.test(candidate)) continue;
    if (!/[\p{L}]{3}/u.test(candidate)) continue;
    return candidate;
  }
  return undefined;
}

function toISODate(year: number, month: number, day: number): string | undefined {
  const fullYear = year < 100 ? (year < 70 ? 2000 + year : 1900 + year) : year;
  if (month < 1 || month > 12 || day < 1 || day > 31) return undefined;

  const date = new Date(Date.UTC(fullYear, month - 1, day));
  if (
    date.getUTCFullYear() !== fullYear ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return undefined;
  }

  return `${fullYear}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function findDate(text: string): string | undefined {
  const isoMatch = text.match(/\b(20\d{2})[\/\-.](\d{1,2})[\/\-.](\d{1,2})\b/);
  if (isoMatch) {
    return toISODate(
      Number.parseInt(isoMatch[1], 10),
      Number.parseInt(isoMatch[2], 10),
      Number.parseInt(isoMatch[3], 10)
    );
  }

  const match = text.match(/\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/);
  if (!match) return undefined;

  let first = Number.parseInt(match[1], 10);
  let second = Number.parseInt(match[2], 10);
  const year = Number.parseInt(match[3], 10);

  if (second > 12 && first <= 12) {
    [first, second] = [second, first];
  }

  return toISODate(year, second, first);
}

export function parseReceiptText(raw: string): ReceiptScanResult {
  const text = normalizeText(raw);
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const merchant = findMerchant(lines);
  const amount = findTotalAmount(lines) ?? findFallbackAmount(lines);
  const date = findDate(text);
  const note = merchant ? `Struk: ${merchant}` : "Struk belanja";

  return {
    merchant,
    amount,
    date,
    note: note.slice(0, 160),
    rawText: text.slice(0, 12_000),
  };
}
