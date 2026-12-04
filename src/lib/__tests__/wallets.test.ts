import { describe, expect, it } from "vitest";
import { computeWalletBalances, walletBalanceMap } from "../wallets";
import type { SharedTransaction, Wallet, WalletAdjustment } from "../../types/tinkyu";

function makeWallet(overrides: Partial<Wallet> & { id: string }): Wallet {
  return {
    workspace_id: "workspace",
    name: "Dompet",
    kind: "cash",
    icon: "wallet",
    color: "#15803D",
    initial_balance: 0,
    include_in_total: true,
    sort_order: 0,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

function makeAdjustment(overrides: Partial<WalletAdjustment> & { id: string; wallet_id: string }): WalletAdjustment {
  return {
    workspace_id: "workspace",
    amount_delta: 0,
    note: "",
    occurred_at: "2026-01-01",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

function makeTransaction(
  overrides: Partial<SharedTransaction> & { id: string; type: SharedTransaction["type"] }
): SharedTransaction {
  return {
    workspace_id: "workspace",
    amount: 0,
    category_id: null,
    wallet_id: null,
    to_wallet_id: null,
    occurred_at: "2026-01-01",
    note: "",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

describe("computeWalletBalances", () => {
  it("starts each wallet at its initial balance", () => {
    const wallets = [
      makeWallet({ id: "a", initial_balance: 100_000 }),
      makeWallet({ id: "b", initial_balance: 50_000 }),
    ];

    expect(computeWalletBalances(wallets, [], [])).toEqual([
      { wallet_id: "a", balance: 100_000 },
      { wallet_id: "b", balance: 50_000 },
    ]);
  });

  it("applies adjustments, income, expense, and both sides of a transfer", () => {
    const wallets = [
      makeWallet({ id: "a", initial_balance: 100_000 }),
      makeWallet({ id: "b", initial_balance: 50_000 }),
    ];
    const adjustments = [makeAdjustment({ id: "adj-1", wallet_id: "a", amount_delta: 20_000 })];
    const transactions = [
      makeTransaction({ id: "tx-1", type: "income", wallet_id: "a", amount: 300_000 }),
      makeTransaction({ id: "tx-2", type: "expense", wallet_id: "a", amount: 40_000 }),
      makeTransaction({
        id: "tx-3",
        type: "transfer",
        wallet_id: "a",
        to_wallet_id: "b",
        amount: 25_000,
      }),
    ];

    expect(computeWalletBalances(wallets, adjustments, transactions)).toEqual([
      { wallet_id: "a", balance: 355_000 },
      { wallet_id: "b", balance: 75_000 },
    ]);
  });

  it("ignores transactions that point at a wallet that is not in the list", () => {
    const wallets = [makeWallet({ id: "a", initial_balance: 10_000 })];
    const transactions = [makeTransaction({ id: "tx-1", type: "income", wallet_id: "ghost", amount: 5_000 })];

    expect(computeWalletBalances(wallets, [], transactions)).toEqual([
      { wallet_id: "a", balance: 10_000 },
    ]);
  });

  it("builds a lookup map keyed by wallet id", () => {
    const map = walletBalanceMap([
      { wallet_id: "a", balance: 1 },
      { wallet_id: "b", balance: 2 },
    ]);

    expect(map.get("a")).toBe(1);
    expect(map.get("b")).toBe(2);
  });
});
