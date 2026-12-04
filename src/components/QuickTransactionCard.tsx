"use client";

import React from "react";
import { PlusIcon } from "@/components/Icons";
import { TransactionForm } from "@/components/TransactionForm";
import type { Category, SharedTransaction, Wallet, WalletBalance } from "@/types/tinkyu";

export interface QuickTransactionCardProps {
  categories: Category[];
  wallets: Wallet[];
  walletBalances: WalletBalance[];
  onSaved: (transaction?: SharedTransaction, deletedId?: string) => Promise<void> | void;
  onCategoryCreated?: (category: Category) => void;
  onCreateWallet?: () => void;
  onOpenFull: () => void;
}

export function QuickTransactionCard({
  categories,
  wallets,
  walletBalances,
  onSaved,
  onCategoryCreated,
  onCreateWallet,
  onOpenFull,
}: QuickTransactionCardProps) {
  return (
    <section
      aria-labelledby="quick-transaction-heading"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 xl:hidden"
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-lime)] text-[var(--accent-lime-ink)]">
              <PlusIcon className="h-4 w-4" />
            </span>
            <h2
              id="quick-transaction-heading"
              className="text-base font-semibold text-[var(--text-primary)]"
            >
              Catat Cepat
            </h2>
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Pengeluaran langsung dari Beranda.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenFull}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl border border-[var(--border-strong)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
        >
          Opsi lengkap
        </button>
      </div>

      <TransactionForm
        categories={categories}
        wallets={wallets}
        walletBalances={walletBalances}
        onSaved={onSaved}
        onCategoryCreated={onCategoryCreated}
        onCreateWallet={onCreateWallet}
        onOpenFull={onOpenFull}
        variant="quick"
      />
    </section>
  );
}
