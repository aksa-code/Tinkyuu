"use client";

import React from "react";
import { ModalDialog } from "@/components/ModalDialog";
import { TransactionForm } from "@/components/TransactionForm";
import type {
  Category,
  SharedTransaction,
  Wallet,
  WalletBalance,
} from "@/types/tinkyu";

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  categories: Category[];
  wallets: Wallet[];
  walletBalances: WalletBalance[];
  editingTransaction?: SharedTransaction | null;
  onSaved: (transaction?: SharedTransaction, deletedId?: string) => Promise<void> | void;
  onCategoryCreated?: (category: Category) => void;
  onCreateWallet?: () => void;
}

export function TransactionModal({
  open,
  onClose,
  categories,
  wallets,
  walletBalances,
  editingTransaction,
  onSaved,
  onCategoryCreated,
  onCreateWallet,
}: TransactionModalProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={editingTransaction ? "Ubah Transaksi Bersama" : "Catat Transaksi Bersama"}
      subtitle="Seluruh catatan ini langsung masuk ke anggaran bersama."
    >
      <TransactionForm
        categories={categories}
        wallets={wallets}
        walletBalances={walletBalances}
        editingTransaction={editingTransaction}
        onSaved={onSaved}
        onCategoryCreated={onCategoryCreated}
        onDone={onClose}
        onCreateWallet={onCreateWallet}
        variant="modal"
      />
    </ModalDialog>
  );
}
