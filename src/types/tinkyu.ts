export type TransactionType = "expense" | "income" | "transfer";

export type CategoryKind = "expense" | "income";

export type WalletKind = "cash" | "bank" | "ewallet" | "other";

export type WalletIconKey =
  | "wallet"
  | "cash"
  | "bank"
  | "card"
  | "ewallet"
  | "piggy"
  | "coins"
  | "vault";

export type CategoryIconKey =
  | "food"
  | "transport"
  | "shopping"
  | "bills"
  | "entertainment"
  | "health"
  | "home"
  | "education"
  | "gift"
  | "savings"
  | "debt"
  | "work"
  | "other";

export interface Workspace {
  id: string;
  name: string;
  cycle_start_day: number;
  partner_a_avatar: string | null;
  partner_b_avatar: string | null;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  workspace_id: string;
  name: string;
  kind: CategoryKind;
  icon: CategoryIconKey;
  color: string;
  monthly_limit: number;
  sort_order: number;
  created_at: string;
}

export interface SharedTransaction {
  id: string;
  workspace_id: string;
  type: TransactionType;
  amount: number;
  category_id: string | null;
  wallet_id: string | null;
  to_wallet_id: string | null;
  occurred_at: string;
  note: string;
  created_at: string;
  updated_at: string;
}

export interface Wallet {
  id: string;
  workspace_id: string;
  name: string;
  kind: WalletKind;
  icon: WalletIconKey;
  color: string;
  initial_balance: number;
  include_in_total: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface WalletAdjustment {
  id: string;
  workspace_id: string;
  wallet_id: string;
  amount_delta: number;
  note: string;
  occurred_at: string;
  created_at: string;
  updated_at: string;
}

export interface WalletBalance {
  wallet_id: string;
  balance: number;
}

export interface Goal {
  id: string;
  workspace_id: string;
  title: string;
  target_amount: number;
  current_amount: number;
  target_date: string | null;
  note: string;
  status: "active" | "completed";
  created_at: string;
  updated_at: string;
}

export interface GoalEntry {
  id: string;
  goal_id: string;
  workspace_id: string;
  entry_type: "deposit" | "withdraw";
  amount: number;
  note: string;
  occurred_at: string;
  created_at: string;
}

export interface WorkspaceBundle {
  workspace: Workspace;
  categories: Category[];
  wallets: Wallet[];
  walletAdjustments: WalletAdjustment[];
  walletBalances: WalletBalance[];
  transactions: SharedTransaction[];
  goals: Goal[];
  goalEntries: GoalEntry[];
}
