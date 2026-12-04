"use client";

import React from "react";
import { DonutChart, type DonutSlice } from "@/components/DonutChart";
import {
  BudgetIcon,
  CategoryGlyph,
  EyeIcon,
  GoalIcon,
  HouseHeartEmblem,
  ReportIcon,
  TransferIcon,
  WalletIcon,
} from "@/components/Icons";
import { QuickTransactionCard, type QuickTransactionCardProps } from "@/components/QuickTransactionCard";
import { EmptyState } from "@/components/StateViews";
import { WalletFace } from "@/components/WalletFace";
import {
  formatDisplayDate,
  formatIDR,
  formatSignedIDR,
  getBudgetCycle,
  isDateInRange,
} from "@/lib/format";
import { walletBalanceMap } from "@/lib/wallets";
import type {
  Category,
  Goal,
  SharedTransaction,
  Wallet,
  WalletBalance,
  Workspace,
} from "@/types/tinkyu";

export type NavTab =
  | "beranda"
  | "dompet"
  | "anggaran"
  | "laporan"
  | "goals"
  | "pengaturan";

interface OverviewViewProps {
  workspace: Workspace;
  categories: Category[];
  wallets: Wallet[];
  walletBalances: WalletBalance[];
  transactions: SharedTransaction[];
  goals: Goal[];
  hideAmounts: boolean;
  onToggleHideAmounts: () => void;
  onNavigate: (tab: NavTab) => void;
  onOpenNewTransaction: () => void;
  onOpenHistory: () => void;
  onEditTransaction: (tx: SharedTransaction) => void;
  onOpenNewGoal: () => void;
  quickAdd: QuickTransactionCardProps;
}

export function OverviewView({
  workspace,
  categories,
  wallets,
  walletBalances,
  transactions,
  goals,
  hideAmounts,
  onToggleHideAmounts,
  onNavigate,
  onOpenNewTransaction,
  onOpenHistory,
  onEditTransaction,
  onOpenNewGoal,
  quickAdd,
}: OverviewViewProps) {
  const currentCycle = getBudgetCycle(workspace.cycle_start_day, 0);
  const prevCycle = getBudgetCycle(workspace.cycle_start_day, -1);

  const balanceMap = walletBalanceMap(walletBalances);
  const walletTotal = wallets
    .filter((wallet) => wallet.include_in_total)
    .reduce((sum, wallet) => sum + (balanceMap.get(wallet.id) ?? 0), 0);

  const currentTxs = transactions.filter((t) =>
    isDateInRange(t.occurred_at, currentCycle.startDate, currentCycle.endDate)
  );
  const prevTxs = transactions.filter((t) =>
    isDateInRange(t.occurred_at, prevCycle.startDate, prevCycle.endDate)
  );

  const currentIncome = currentTxs
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + t.amount, 0);
  const currentExpense = currentTxs
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + t.amount, 0);

  const prevNet = prevTxs.reduce((sum, t) => {
    if (t.type === "income") return sum + t.amount;
    if (t.type === "expense") return sum - t.amount;
    return sum;
  }, 0);
  const currentNet = currentIncome - currentExpense;

  let cycleSubtext = `Siklus ${currentCycle.label}`;
  let cycleTone: "positive" | "negative" | "neutral" = "neutral";
  if (prevTxs.length > 0 && prevNet !== 0) {
    const deltaPct = Math.round(((currentNet - prevNet) / Math.abs(prevNet)) * 100);
    const sign = deltaPct > 0 ? "+" : "";
    cycleTone = deltaPct >= 0 ? "positive" : "negative";
    cycleSubtext = `${sign}${deltaPct}% arus bersih dibanding siklus lalu (${prevCycle.label})`;
  } else if (currentTxs.length > 0) {
    cycleSubtext = `Masuk ${hideAmounts ? "•••" : formatIDR(currentIncome)} · Keluar ${
      hideAmounts ? "•••" : formatIDR(currentExpense)
    }`;
  }

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const walletMap = new Map(wallets.map((w) => [w.id, w]));

  const expenseByCategory = new Map<string, number>();
  for (const tx of currentTxs) {
    if (tx.type !== "expense") continue;
    const key = tx.category_id && categoryMap.has(tx.category_id) ? tx.category_id : "uncategorized";
    expenseByCategory.set(key, (expenseByCategory.get(key) ?? 0) + tx.amount);
  }

  const rawSlices: DonutSlice[] = Array.from(expenseByCategory.entries())
    .map(([key, amount]) => {
      const cat = categoryMap.get(key);
      return {
        id: key,
        label: cat?.name ?? "Lainnya",
        amount,
        color: cat?.color ?? "#64748B",
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const topSlices: DonutSlice[] =
    rawSlices.length <= 4
      ? rawSlices
      : [
          ...rawSlices.slice(0, 3),
          {
            id: "other-grouped",
            label: "Lainnya",
            amount: rawSlices.slice(3).reduce((s, x) => s + x.amount, 0),
            color: "#94A3B8",
          },
        ];

  const recentTransactions = transactions.slice(0, 5);
  const highlightedGoals = goals.slice(0, 3);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          Halo, kita!
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Pantau arus kas dan anggaran {workspace.name} di satu ruang bersama.
        </p>
      </header>

      <section
        aria-label="Saldo bersama"
        className="relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] p-5 sm:p-7"
        style={{ background: "var(--hero-gradient)" }}
      >
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-[var(--text-secondary)]">Saldo Bersama</span>
              <button
                type="button"
                onClick={onToggleHideAmounts}
                aria-pressed={hideAmounts}
                aria-label={hideAmounts ? "Tampilkan nominal saldo" : "Sembunyikan nominal saldo"}
                className="inline-flex min-h-[44px] min-w-[44px] -my-2 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10"
              >
                <EyeIcon off={hideAmounts} className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-2 text-2xl sm:text-4xl font-bold tracking-tight tabular-nums text-[var(--text-primary)] [overflow-wrap:anywhere]">
              {hideAmounts ? "Rp •••••••" : formatIDR(walletTotal)}
            </p>
            <p
              className={`mt-2 text-xs sm:text-sm font-medium ${
                cycleTone === "positive"
                  ? "text-[var(--positive-on-hero)]"
                  : cycleTone === "negative"
                    ? "text-[var(--negative)]"
                    : "text-[var(--text-secondary)]"
              }`}
            >
              {cycleSubtext}
            </p>
          </div>

          <div className="flex shrink-0 items-center justify-center rounded-2xl p-1 sm:p-2">
            <HouseHeartEmblem className="w-10 h-10 sm:w-20 sm:h-20" />
          </div>
        </div>
      </section>

      <QuickTransactionCard {...quickAdd} />

      <section aria-label="Dompet bersama" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <WalletIcon className="w-4 h-4 text-[var(--text-secondary)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Dompet Bersama</h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("dompet")}
            className="inline-flex min-h-[44px] items-center px-2 text-sm font-semibold text-[var(--positive)] hover:underline"
          >
            Kelola Dompet →
          </button>
        </div>

        {wallets.length > 0 ? (
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {wallets.map((wallet) => {
              const balance = balanceMap.get(wallet.id) ?? 0;
              return (
                <li key={wallet.id}>
                  <WalletFace
                    wallet={wallet}
                    balance={balance}
                    size="sm"
                    hideAmounts={hideAmounts}
                  />
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState
            title="Belum ada dompet"
            description="Tambahkan dompet tunai, rekening bank, atau e-wallet agar saldo bersama lebih rapi."
            actionLabel="Tambah Dompet"
            onAction={() => onNavigate("dompet")}
          />
        )}
      </section>

      <section aria-label="Aksi cepat" className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate("anggaran")}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
        >
          <BudgetIcon className="w-4 h-4" />
          <span>Atur Anggaran</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("laporan")}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
        >
          <ReportIcon className="w-4 h-4" />
          <span>Lihat Laporan</span>
        </button>

        <button
          type="button"
          onClick={onOpenNewGoal}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
        >
          <GoalIcon className="w-4 h-4" />
          <span>Tambah Goal</span>
        </button>
      </section>

      <div className="grid grid-cols-1 @3xl:grid-cols-12 gap-5">
        <section
          aria-labelledby="overview-chart-heading"
          className="@3xl:col-span-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 id="overview-chart-heading" className="text-base font-semibold text-[var(--text-primary)]">
                Ringkasan Siklus Ini
              </h2>
              <p className="text-xs text-[var(--text-muted)]">{currentCycle.label}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("laporan")}
              className="inline-flex min-h-[44px] items-center px-2 text-sm font-semibold text-[var(--positive)] hover:underline"
            >
              Lihat Detail →
            </button>
          </div>

          {currentExpense > 0 ? (
            <DonutChart
              slices={topSlices}
              totalAmount={currentExpense}
              hiddenValues={hideAmounts}
              centerLabel="Keluar siklus ini"
            />
          ) : (
            <EmptyState
              title="Belum ada pengeluaran di siklus ini"
              description="Catat pengeluaran bersama agar pembagian per kategori muncul di sini."
              actionLabel="Catat Transaksi"
              onAction={onOpenNewTransaction}
            />
          )}
        </section>

        <section
          aria-labelledby="overview-recent-heading"
          className="@3xl:col-span-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 id="overview-recent-heading" className="text-base font-semibold text-[var(--text-primary)]">
              Transaksi Terbaru
            </h2>
            <button
              type="button"
              onClick={onOpenHistory}
              className="inline-flex min-h-[44px] items-center px-2 text-sm font-semibold text-[var(--positive)] hover:underline"
            >
              Lihat Semua →
            </button>
          </div>

          {recentTransactions.length > 0 ? (
            <ul className="space-y-2.5">
              {recentTransactions.map((tx) => {
                const cat = tx.category_id ? categoryMap.get(tx.category_id) : undefined;
                const isTransfer = tx.type === "transfer";
                const sourceWallet = tx.wallet_id ? walletMap.get(tx.wallet_id) : undefined;
                const destWallet = tx.to_wallet_id ? walletMap.get(tx.to_wallet_id) : undefined;
                const subtitle = [
                  formatDisplayDate(tx.occurred_at),
                  isTransfer ? "Transfer" : cat?.name ?? sourceWallet?.name,
                ]
                  .filter(Boolean)
                  .join(" · ");

                return (
                  <li key={tx.id}>
                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      className="flex w-full min-h-[56px] items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-3.5 py-2.5 text-left hover:bg-[var(--bg-hover)] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--text-primary)]"
                          style={{
                            backgroundColor:
                              tx.type === "income"
                                ? "var(--positive-bg)"
                                : isTransfer
                                  ? "var(--nav-active-bg)"
                                  : "var(--bg-subtle)",
                          }}
                        >
                          {isTransfer ? (
                            <TransferIcon className="w-5 h-5" />
                          ) : (
                            <CategoryGlyph icon={cat?.icon ?? "other"} className="w-5 h-5" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                            {isTransfer
                              ? tx.note || `${sourceWallet?.name ?? "Dompet"} → ${destWallet?.name ?? "Dompet"}`
                              : tx.note ||
                                cat?.name ||
                                (tx.type === "income" ? "Pemasukan Bersama" : "Pengeluaran Bersama")}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">{subtitle}</p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 text-sm font-bold tabular-nums ${
                          tx.type === "income"
                            ? "text-[var(--positive)]"
                            : tx.type === "expense"
                              ? "text-[var(--negative)]"
                              : "text-[var(--text-primary)]"
                        }`}
                      >
                        {hideAmounts ? "Rp •••••" : formatSignedIDR(tx.amount, tx.type)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState
              title="Belum ada transaksi tercatat"
              description="Pemasukan dan pengeluaran bersama yang dicatat oleh salah satu dari Anda akan langsung tampil di sini."
              actionLabel="Catat Transaksi Pertama"
              onAction={onOpenNewTransaction}
            />
          )}
        </section>
      </div>

      <section
        aria-labelledby="overview-goals-heading"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h2 id="overview-goals-heading" className="text-base font-semibold text-[var(--text-primary)]">
              Goals Bersama
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Target tabungan atau rencana keuangan yang dibangun bersama.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("goals")}
            className="inline-flex min-h-[44px] items-center px-2 text-sm font-semibold text-[var(--positive)] hover:underline"
          >
            Kelola Goals →
          </button>
        </div>

        {highlightedGoals.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {highlightedGoals.map((goal) => {
              const pct = Math.min(100, Math.round((goal.current_amount / goal.target_amount) * 100));
              return (
                <div
                  key={goal.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">{goal.title}</h3>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold ${
                        goal.status === "completed"
                          ? "bg-[var(--positive-bg)] text-[var(--positive)]"
                          : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {pct}%
                    </span>
                  </div>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                    <div
                      className="h-full rounded-full bg-[var(--positive)] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="mt-2.5 text-xs tabular-nums text-[var(--text-secondary)]">
                    {hideAmounts ? "Rp •••" : formatIDR(goal.current_amount)} dari{" "}
                    {hideAmounts ? "Rp •••" : formatIDR(goal.target_amount)}
                  </p>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState
            title="Belum ada goal bersama"
            description="Buat target dana bersama seperti dana darurat, liburan, atau keperluan rumah tangga."
            actionLabel="Buat Goal Pertama"
            onAction={onOpenNewGoal}
          />
        )}
      </section>
    </div>
  );
}
