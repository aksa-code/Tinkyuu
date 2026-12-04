"use client";

import React, { useMemo, useState } from "react";
import { DonutChart, type DonutSlice } from "@/components/DonutChart";
import { EmptyState } from "@/components/StateViews";
import { formatIDR, getBudgetCycle, isDateInRange } from "@/lib/format";
import type { Category, SharedTransaction, Workspace } from "@/types/tinkyu";

interface ReportsViewProps {
  workspace: Workspace;
  categories: Category[];
  transactions: SharedTransaction[];
  hideAmounts: boolean;
  onOpenNewTransaction: () => void;
}

export function ReportsView({
  workspace,
  categories,
  transactions,
  hideAmounts,
  onOpenNewTransaction,
}: ReportsViewProps) {
  const [cycleOffset, setCycleOffset] = useState(0);

  const selectedCycle = getBudgetCycle(workspace.cycle_start_day, cycleOffset);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const cycleTransactions = useMemo(
    () =>
      transactions.filter((tx) =>
        isDateInRange(tx.occurred_at, selectedCycle.startDate, selectedCycle.endDate)
      ),
    [transactions, selectedCycle]
  );

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of cycleTransactions) {
      if (tx.type === "income") income += tx.amount;
      else if (tx.type === "expense") expense += tx.amount;
    }
    return { income, expense, net: income - expense };
  }, [cycleTransactions]);

  const categoryBreakdown = useMemo(() => {
    const grouped = new Map<string, { amount: number; count: number }>();
    for (const tx of cycleTransactions) {
      if (tx.type !== "expense") continue;
      const key = tx.category_id && categoryMap.has(tx.category_id) ? tx.category_id : "uncategorized";
      const prev = grouped.get(key) ?? { amount: 0, count: 0 };
      grouped.set(key, { amount: prev.amount + tx.amount, count: prev.count + 1 });
    }

    return Array.from(grouped.entries())
      .map(([id, stats]) => {
        const cat = categoryMap.get(id);
        return {
          id,
          label: cat?.name ?? "Lainnya",
          color: cat?.color ?? "#64748B",
          limit: cat?.monthly_limit ?? 0,
          amount: stats.amount,
          count: stats.count,
        };
      })
      .sort((a, b) => b.amount - a.amount);
  }, [cycleTransactions, categoryMap]);

  const slices: DonutSlice[] = categoryBreakdown.map((item) => ({
    id: item.id,
    label: item.label,
    amount: item.amount,
    color: item.color,
  }));

  const sixCycleTrend = useMemo(() => {
    const items = [];
    for (let offset = -5; offset <= 0; offset += 1) {
      const period = getBudgetCycle(workspace.cycle_start_day, offset);
      let income = 0;
      let expense = 0;
      for (const tx of transactions) {
        if (!isDateInRange(tx.occurred_at, period.startDate, period.endDate)) continue;
        if (tx.type === "income") income += tx.amount;
        else if (tx.type === "expense") expense += tx.amount;
      }
      items.push({
        key: period.key,
        shortLabel: period.label.split(" ")[0] ?? period.key,
        fullLabel: period.label,
        income,
        expense,
      });
    }
    const maxVal = Math.max(1, ...items.flatMap((i) => [i.income, i.expense]));
    return { items, maxVal };
  }, [workspace.cycle_start_day, transactions]);

  const hasAnyTrendData = sixCycleTrend.items.some((i) => i.income > 0 || i.expense > 0);

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Laporan & Ringkasan
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Analisis pemasukan, pengeluaran, dan tren siklus anggaran bersama.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5">
          <button
            type="button"
            onClick={() => setCycleOffset((o) => o - 1)}
            aria-label="Siklus sebelumnya"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            ←
          </button>
          <span className="px-2 text-sm font-semibold text-[var(--text-primary)] min-w-[140px] text-center">
            {selectedCycle.label}
          </span>
          <button
            type="button"
            onClick={() => setCycleOffset((o) => Math.min(0, o + 1))}
            disabled={cycleOffset === 0}
            aria-label="Siklus berikutnya"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-40"
          >
            →
          </button>
        </div>
      </header>

      <section aria-label="Ringkasan periode terpilih" className="grid grid-cols-3 gap-2 @md:gap-3">
        <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 @md:p-4">
          <p className="text-[11px] font-medium leading-tight text-[var(--text-muted)] @md:text-xs">Total Pemasukan</p>
          <p className="mt-1 text-[15px] font-bold leading-tight tabular-nums [overflow-wrap:anywhere] text-[var(--positive)] @md:mt-1.5 @md:text-xl">
            {hideAmounts ? "Rp •••••" : formatIDR(totals.income)}
          </p>
        </div>
        <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 @md:p-4">
          <p className="text-[11px] font-medium leading-tight text-[var(--text-muted)] @md:text-xs">Total Pengeluaran</p>
          <p className="mt-1 text-[15px] font-bold leading-tight tabular-nums [overflow-wrap:anywhere] text-[var(--negative)] @md:mt-1.5 @md:text-xl">
            {hideAmounts ? "Rp •••••" : formatIDR(totals.expense)}
          </p>
        </div>
        <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 @md:p-4">
          <p className="text-[11px] font-medium leading-tight text-[var(--text-muted)] @md:text-xs">Arus Bersih Periode</p>
          <p
            className={`mt-1 text-[15px] font-bold leading-tight tabular-nums [overflow-wrap:anywhere] @md:mt-1.5 @md:text-xl ${
              totals.net >= 0 ? "text-[var(--positive)]" : "text-[var(--negative)]"
            }`}
          >
            {hideAmounts ? "Rp •••••" : formatIDR(totals.net)}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 @3xl:grid-cols-12 gap-5">
        <section
          aria-labelledby="report-category-heading"
          className="@3xl:col-span-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
        >
          <h2 id="report-category-heading" className="text-base font-semibold text-[var(--text-primary)] mb-4">
            Pengeluaran per Kategori ({selectedCycle.label})
          </h2>

          {totals.expense > 0 ? (
            <DonutChart
              slices={slices}
              totalAmount={totals.expense}
              hiddenValues={hideAmounts}
              centerLabel="Pengeluaran"
            />
          ) : (
            <EmptyState
              title="Belum ada pengeluaran di siklus ini"
              description="Saat ada pengeluaran tercatat pada periode ini, rincian kategorinya akan muncul di sini."
              actionLabel="Catat Transaksi"
              onAction={onOpenNewTransaction}
            />
          )}
        </section>

        <section
          aria-labelledby="report-trend-heading"
          className="@3xl:col-span-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 id="report-trend-heading" className="text-base font-semibold text-[var(--text-primary)]">
                Pemasukan vs Pengeluaran (6 Siklus Terakhir)
              </h2>
              <p className="text-xs text-[var(--text-muted)]">Dihitung langsung dari catatan transaksi nyata.</p>
            </div>
          </div>

          {hasAnyTrendData ? (
            <div className="space-y-4">
              <div className="flex items-center gap-4 text-xs text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[var(--positive)]" aria-hidden="true" />
                  Pemasukan
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[var(--negative)]" aria-hidden="true" />
                  Pengeluaran
                </span>
              </div>
              <div className="space-y-3">
                {sixCycleTrend.items.map((item) => {
                  const incomePct = Math.round((item.income / sixCycleTrend.maxVal) * 100);
                  const expensePct = Math.round((item.expense / sixCycleTrend.maxVal) * 100);
                  return (
                    <div key={item.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--text-primary)]">{item.fullLabel}</span>
                        <span className="tabular-nums text-[var(--text-muted)]">
                          {hideAmounts
                            ? "••• / •••"
                            : `+${formatIDR(item.income)} · -${formatIDR(item.expense)}`}
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div className="h-2 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--positive)]"
                            style={{ width: `${incomePct}%` }}
                          />
                        </div>
                        <div className="h-2 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--negative)]"
                            style={{ width: `${expensePct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <EmptyState
              title="Belum ada riwayat 6 siklus"
              description="Grafik perbandingan akan muncul otomatis setelah Anda mencatat pemasukan atau pengeluaran."
            />
          )}
        </section>
      </div>

      {categoryBreakdown.length > 0 ? (
        <section
          aria-labelledby="report-table-heading"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
        >
          <h2 id="report-table-heading" className="text-base font-semibold text-[var(--text-primary)] mb-4">
            Rincian Pos Pengeluaran ({selectedCycle.label})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                  <th className="py-2.5 pr-4 font-semibold">Kategori</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Transaksi</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Total</th>
                  <th className="py-2.5 pl-3 font-semibold text-right">Batas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {categoryBreakdown.map((row) => (
                  <tr key={row.id}>
                    <td className="py-3 pr-4 font-medium text-[var(--text-primary)]">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: row.color }}
                          aria-hidden="true"
                        />
                        {row.label}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-[var(--text-secondary)]">
                      {row.count}
                    </td>
                    <td className="py-3 px-3 text-right font-semibold tabular-nums text-[var(--text-primary)]">
                      {hideAmounts ? "Rp •••" : formatIDR(row.amount)}
                    </td>
                    <td className="py-3 pl-3 text-right tabular-nums text-[var(--text-secondary)]">
                      {row.limit > 0 ? (hideAmounts ? "Rp •••" : formatIDR(row.limit)) : "Tanpa batas"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
