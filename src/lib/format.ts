const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const monthYearFormatter = new Intl.DateTimeFormat("id-ID", {
  month: "long",
  year: "numeric",
});

export function formatIDR(amount: number): string {
  return idrFormatter.format(Math.round(amount));
}

export function formatSignedIDR(
  amount: number,
  type: "income" | "expense" | "transfer"
): string {
  const prefix = type === "income" ? "+ " : type === "expense" ? "- " : "";
  return `${prefix}${formatIDR(Math.abs(amount))}`;
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return "";
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return isoDate;

  const target = new Date(year, month - 1, day);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((today.getTime() - target.getTime()) / 86_400_000);

  if (diffDays === 0) return "Hari ini";
  if (diffDays === 1) return "Kemarin";
  return dateFormatter.format(target);
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export interface CyclePeriod {
  key: string;
  label: string;
  startDate: string;
  endDate: string;
}

function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Compute budget cycle range for a given reference month offset (0 = current cycle, -1 = previous cycle).
 */
export function getBudgetCycle(cycleStartDay: number, offset = 0, referenceDate = new Date()): CyclePeriod {
  const safeDay = Math.min(Math.max(cycleStartDay, 1), 28);
  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth();
  const refDay = referenceDate.getDate();

  // If today is before the cycle start day, the active cycle began in the previous calendar month.
  const baseMonthOffset = refDay >= safeDay ? 0 : -1;
  const startMonthDate = new Date(refYear, refMonth + baseMonthOffset + offset, safeDay);
  const nextCycleStart = new Date(
    startMonthDate.getFullYear(),
    startMonthDate.getMonth() + 1,
    safeDay
  );
  const endDateObj = new Date(nextCycleStart.getTime() - 86_400_000);

  const startDate = toISODate(startMonthDate);
  const endDate = toISODate(endDateObj);
  const key = `${startMonthDate.getFullYear()}-${String(startMonthDate.getMonth() + 1).padStart(2, "0")}`;

  const label =
    safeDay === 1
      ? monthYearFormatter.format(startMonthDate)
      : `${dateFormatter.format(startMonthDate)} - ${dateFormatter.format(endDateObj)}`;

  return { key, label, startDate, endDate };
}

export function isDateInRange(isoDate: string, startDate: string, endDate: string): boolean {
  return isoDate >= startDate && isoDate <= endDate;
}

export function sanitizeAmountInput(raw: string): number {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return 0;
  return Number.parseInt(digits, 10);
}
