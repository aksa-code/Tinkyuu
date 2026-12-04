import React from "react";
import { formatIDR } from "@/lib/format";

export interface DonutSlice {
  id: string;
  label: string;
  amount: number;
  color: string;
}

interface DonutChartProps {
  slices: DonutSlice[];
  totalAmount: number;
  hiddenValues?: boolean;
  centerLabel?: string;
}

export function DonutChart({
  slices,
  totalAmount,
  hiddenValues = false,
  centerLabel = "Total keluar",
}: DonutChartProps) {
  const radius = 56;
  const strokeWidth = 18;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 144 144" className="h-full w-full -rotate-90" role="img" aria-label="Grafik proporsi pengeluaran per kategori">
          <circle
            cx="72"
            cy="72"
            r={radius}
            fill="none"
            stroke="var(--bg-subtle)"
            strokeWidth={strokeWidth}
          />
          {totalAmount > 0
            ? slices.map((slice) => {
                const fraction = slice.amount / totalAmount;
                const segmentLength = Math.max(fraction * circumference - 2, 0);
                const offset = -cumulativePercent * circumference;
                cumulativePercent += fraction;

                return (
                  <circle
                    key={slice.id}
                    cx="72"
                    cy="72"
                    r={radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${segmentLength} ${circumference}`}
                    strokeDashoffset={offset}
                    strokeLinecap="butt"
                  />
                );
              })
            : null}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
          <span className="text-[11px] font-medium text-[var(--text-muted)]">{centerLabel}</span>
          <span className="mt-0.5 text-sm font-bold tabular-nums text-[var(--text-primary)] break-all">
            {hiddenValues ? "Rp ••••••" : formatIDR(totalAmount)}
          </span>
        </div>
      </div>

      <ul className="w-full space-y-2.5 min-w-0">
        {slices.map((slice) => {
          const pct = totalAmount > 0 ? Math.round((slice.amount / totalAmount) * 100) : 0;
          return (
            <li key={slice.id} className="flex items-center justify-between gap-3 text-sm">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: slice.color }}
                  aria-hidden="true"
                />
                <span className="truncate text-[var(--text-primary)]">{slice.label}</span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                <span className="text-xs text-[var(--text-muted)]">
                  {hiddenValues ? "•••" : formatIDR(slice.amount)}
                </span>
                <span className="w-9 text-right font-semibold text-[var(--text-primary)]">{pct}%</span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
