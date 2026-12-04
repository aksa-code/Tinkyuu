"use client";

import React, { useMemo, useState } from "react";
import { CategoryGlyph, PlusIcon, TransferIcon } from "@/components/Icons";
import { EmptyState } from "@/components/StateViews";
import {
  formatDisplayDate,
  formatIDR,
  formatSignedIDR,
  getBudgetCycle,
  isDateInRange,
} from "@/lib/format";
import type { Category, SharedTransaction, Wallet, Workspace } from "@/types/tinkyu";

interface TransactionsViewProps {
  workspace: Workspace;
  categories: Category[];
  wallets: Wallet[];
  transactions: SharedTransaction[];
  hideAmounts: boolean;
  onOpenNewTransaction: () => void;
  onEditTransaction: (tx: SharedTransaction) => void;
  embedded?: boolean;
  initialPeriod?: "current" | "prev" | "all";
}

export function TransactionsView({
  workspace,
  categories,
  wallets,
  transactions,
  hideAmounts,
  onOpenNewTransaction,
  onEditTransaction,
  embedded = false,
  initialPeriod = "current",
}: TransactionsViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "expense" | "income" | "transfer">("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [walletFilter, setWalletFilter] = useState("all");
  const [periodFilter, setPeriodFilter] = useState<"current" | "prev" | "all">(initialPeriod);

  const currentCycle = getBudgetCycle(workspace.cycle_start_day, 0);
  const prevCycle = getBudgetCycle(workspace.cycle_start_day, -1);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets]);

  const filtered = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== "all" && tx.type !== typeFilter) return false;
      if (categoryFilter !== "all" && tx.category_id !== categoryFilter) return false;
      if (
        walletFilter !== "all" &&
        tx.wallet_id !== walletFilter &&
        tx.to_wallet_id !== walletFilter
      ) {
        return false;
      }
      if (periodFilter === "current" && !isDateInRange(tx.occurred_at, currentCycle.startDate, currentCycle.endDate)) {
        return false;
      }
      if (periodFilter === "prev" && !isDateInRange(tx.occurred_at, prevCycle.startDate, prevCycle.endDate)) {
        return false;
      }
      if (query) {
        const catName = tx.category_id ? categoryMap.get(tx.category_id)?.name ?? "" : "";
        const walletName = tx.wallet_id ? walletMap.get(tx.wallet_id)?.name ?? "" : "";
        const destWalletName = tx.to_wallet_id ? walletMap.get(tx.to_wallet_id)?.name ?? "" : "";
        const haystack = `${tx.note} ${catName} ${walletName} ${destWalletName}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [transactions, typeFilter, categoryFilter, walletFilter, periodFilter, searchQuery, currentCycle, prevCycle, categoryMap, walletMap]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.type === "income") income += tx.amount;
      else if (tx.type === "expense") expense += tx.amount;
    }
    return { income, expense, net: income - expense };
  }, [filtered]);

  return (
    <div className="space-y-6">
      {!embedded ? (
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Transaksi Bersama
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Semua pemasukan dan pengeluaran yang dikelola bersama. Ketuk baris transaksi untuk mengubah atau menghapus.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenNewTransaction}
          className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--accent-lime)] px-5 text-sm font-semibold text-[var(--accent-lime-ink)] hover:bg-[var(--accent-lime-hover)] sm:w-auto"
        >
          <PlusIcon className="w-4 h-4" />
          <span>Catat Transaksi</span>
        </button>
      </header>
      ) : null}

      <search className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-5">
          <div className="col-span-2 @3xl:col-span-1">
            <label htmlFor="filter-search" className="block text-xs font-medium text-[var(--text-secondary)]">
              Cari catatan atau kategori
            </label>
            <input
              id="filter-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Contoh: makan siang"
              className="mt-1 w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="col-span-2 sm:col-span-1 @3xl:col-span-1">
            <label htmlFor="filter-period" className="block text-xs font-medium text-[var(--text-secondary)]">
              Periode
            </label>
            <select
              id="filter-period"
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value as "current" | "prev" | "all")}
              className="mt-1 w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
            >
              <option value="current">Siklus ini ({currentCycle.label})</option>
              <option value="prev">Siklus lalu ({prevCycle.label})</option>
              <option value="all">Semua waktu</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-type" className="block text-xs font-medium text-[var(--text-secondary)]">
              Jenis
            </label>
            <select
              id="filter-type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as "all" | "expense" | "income" | "transfer")}
              className="mt-1 w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
            >
              <option value="all">Semua jenis</option>
              <option value="expense">Pengeluaran</option>
              <option value="income">Pemasukan</option>
              <option value="transfer">Transfer</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-category" className="block text-xs font-medium text-[var(--text-secondary)]">
              Kategori
            </label>
            <select
              id="filter-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="mt-1 w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
            >
              <option value="all">Semua kategori</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-2 sm:col-span-1">
            <label htmlFor="filter-wallet" className="block text-xs font-medium text-[var(--text-secondary)]">
              Dompet
            </label>
            <select
              id="filter-wallet"
              value={walletFilter}
              onChange={(e) => setWalletFilter(e.target.value)}
              className="mt-1 w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
            >
              <option value="all">Semua dompet</option>
              {wallets.map((wallet) => (
                <option key={wallet.id} value={wallet.id}>
                  {wallet.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </search>

      <section
        aria-label="Ringkasan hasil filter"
        className={`grid ${embedded ? "grid-cols-3 gap-2" : "grid-cols-1 @lg:grid-cols-3 gap-3"}`}
      >
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:p-4">
          <p className="text-[11px] font-medium text-[var(--text-muted)] sm:text-xs">Total Pemasukan</p>
          <p className="mt-1 text-sm font-bold tabular-nums [overflow-wrap:anywhere] text-[var(--positive)] sm:text-lg">
            {hideAmounts ? "Rp �?��?��?��?��?�" : formatIDR(totals.income)}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:p-4">
          <p className="text-[11px] font-medium text-[var(--text-muted)] sm:text-xs">Total Pengeluaran</p>
          <p className="mt-1 text-sm font-bold tabular-nums [overflow-wrap:anywhere] text-[var(--negative)] sm:text-lg">
            {hideAmounts ? "Rp �?��?��?��?��?�" : formatIDR(totals.expense)}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:p-4">
          <p className="text-[11px] font-medium text-[var(--text-muted)] sm:text-xs">Selisih Bersih</p>
          <p className="mt-1 text-sm font-bold tabular-nums [overflow-wrap:anywhere] text-[var(--text-primary)] sm:text-lg">
            {hideAmounts ? "Rp �?��?��?��?��?�" : formatIDR(totals.net)}
          </p>
        </div>
      </section>

      <section aria-label="Daftar transaksi" className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
        {transactions.length === 0 ? (
          <EmptyState
            title="Belum ada transaksi bersama"
            description="Mulai catat pemasukan atau pengeluaran pertama Anda berdua di Tinkyu."
            actionLabel="Catat Transaksi Pertama"
            onAction={onOpenNewTransaction}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="Tidak ada transaksi yang cocok"
            description="Coba ubah filter periode, kategori, atau kata kunci pencarian."
            actionLabel="Reset Filter"
            onAction={() => {
              setSearchQuery("");
              setTypeFilter("all");
              setCategoryFilter("all");
              setWalletFilter("all");
              setPeriodFilter("all");
            }}
          />
        ) : (
          <ul className="space-y-2.5">
            {filtered.map((tx) => {
              const cat = tx.category_id ? categoryMap.get(tx.category_id) : undefined;
              const isTransfer = tx.type === "transfer";
              const sourceWallet = tx.wallet_id ? walletMap.get(tx.wallet_id) : undefined;
              const destWallet = tx.to_wallet_id ? walletMap.get(tx.to_wallet_id) : undefined;
              const typeLabel = isTransfer
                ? "Transfer"
                : tx.type === "income"
                  ? "Pemasukan"
                  : "Pengeluaran";
              const subtitle = [
                formatDisplayDate(tx.occurred_at),
                isTransfer
                  ? `${sourceWallet?.name ?? "Dompet"} → ${destWallet?.name ?? "Dompet"}`
                  : `${cat?.name ?? "Tanpa kategori"}${sourceWallet ? ` · ${sourceWallet.name}` : ""}`,
              ]
                .filter(Boolean)
                .join(" · ");

              return (
                <li key={tx.id}>
                  <button
                    type="button"
                    onClick={() => onEditTransaction(tx)}
                    className="flex w-full min-h-[60px] items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 px-3.5 py-3 text-left hover:bg-[var(--bg-hover)] transition-colors"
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

                    <div className="text-right shrink-0">
                      <p
                        className={`text-sm font-bold tabular-nums ${
                          tx.type === "income"
                            ? "text-[var(--positive)]"
                            : tx.type === "expense"
                              ? "text-[var(--negative)]"
                              : "text-[var(--text-primary)]"
                        }`}
                      >
                        {hideAmounts ? "Rp •••••" : formatSignedIDR(tx.amount, tx.type)}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">{typeLabel}</p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
