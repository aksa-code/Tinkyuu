"use client";

import React from "react";
import { ModalDialog } from "@/components/ModalDialog";
import { TransactionsView } from "@/components/views/TransactionsView";
import type { Category, SharedTransaction, Wallet, Workspace } from "@/types/tinkyu";

interface TransactionHistoryDialogProps {
  open: boolean;
  onClose: () => void;
  workspace: Workspace;
  categories: Category[];
  wallets: Wallet[];
  transactions: SharedTransaction[];
  hideAmounts: boolean;
  onOpenNewTransaction: () => void;
  onEditTransaction: (tx: SharedTransaction) => void;
}

export function TransactionHistoryDialog({
  open,
  onClose,
  workspace,
  categories,
  wallets,
  transactions,
  hideAmounts,
  onOpenNewTransaction,
  onEditTransaction,
}: TransactionHistoryDialogProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Riwayat Transaksi"
      subtitle="Cari, filter, dan buka transaksi untuk diubah."
      size="lg"
    >
      <TransactionsView
        workspace={workspace}
        categories={categories}
        wallets={wallets}
        transactions={transactions}
        hideAmounts={hideAmounts}
        onOpenNewTransaction={onOpenNewTransaction}
        onEditTransaction={onEditTransaction}
        embedded
        initialPeriod="all"
      />
    </ModalDialog>
  );
}
