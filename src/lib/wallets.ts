import type {
  SharedTransaction,
  Wallet,
  WalletAdjustment,
  WalletBalance,
  WalletIconKey,
  WalletKind,
} from "@/types/tinkyu";

export const WALLET_KIND_OPTIONS: Array<{ value: WalletKind; label: string }> = [
  { value: "cash", label: "Tunai" },
  { value: "bank", label: "Bank" },
  { value: "ewallet", label: "E-wallet" },
  { value: "other", label: "Lainnya" },
];

export const WALLET_KIND_LABELS: Record<WalletKind, string> = {
  cash: "Tunai",
  bank: "Bank",
  ewallet: "E-wallet",
  other: "Lainnya",
};

export const WALLET_ICON_OPTIONS: Array<{ value: WalletIconKey; label: string }> = [
  { value: "wallet", label: "Dompet" },
  { value: "cash", label: "Uang Tunai" },
  { value: "bank", label: "Bank" },
  { value: "card", label: "Kartu" },
  { value: "ewallet", label: "E-wallet" },
  { value: "piggy", label: "Celengan" },
  { value: "coins", label: "Koin" },
  { value: "vault", label: "Brankas" },
];

export const WALLET_ICON_KEYS = new Set<WalletIconKey>(
  WALLET_ICON_OPTIONS.map((option) => option.value)
);

const DEFAULT_ICON_BY_KIND: Record<WalletKind, WalletIconKey> = {
  cash: "cash",
  bank: "bank",
  ewallet: "ewallet",
  other: "wallet",
};

export function defaultWalletIcon(kind: WalletKind): WalletIconKey {
  return DEFAULT_ICON_BY_KIND[kind] ?? "wallet";
}

export function computeWalletBalances(
  wallets: Wallet[],
  adjustments: WalletAdjustment[],
  transactions: SharedTransaction[]
): WalletBalance[] {
  const balances = new Map<string, number>();
  for (const wallet of wallets) balances.set(wallet.id, wallet.initial_balance);

  for (const adjustment of adjustments) {
    balances.set(
      adjustment.wallet_id,
      (balances.get(adjustment.wallet_id) ?? 0) + adjustment.amount_delta
    );
  }

  for (const tx of transactions) {
    if (tx.type === "income" && tx.wallet_id) {
      balances.set(tx.wallet_id, (balances.get(tx.wallet_id) ?? 0) + tx.amount);
    } else if (tx.type === "expense" && tx.wallet_id) {
      balances.set(tx.wallet_id, (balances.get(tx.wallet_id) ?? 0) - tx.amount);
    } else if (tx.type === "transfer") {
      if (tx.wallet_id) {
        balances.set(tx.wallet_id, (balances.get(tx.wallet_id) ?? 0) - tx.amount);
      }
      if (tx.to_wallet_id) {
        balances.set(tx.to_wallet_id, (balances.get(tx.to_wallet_id) ?? 0) + tx.amount);
      }
    }
  }

  return wallets.map((wallet) => ({
    wallet_id: wallet.id,
    balance: balances.get(wallet.id) ?? 0,
  }));
}

export function walletBalanceMap(balances: WalletBalance[]): Map<string, number> {
  return new Map(balances.map((item) => [item.wallet_id, item.balance]));
}
