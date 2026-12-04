import { NextResponse } from "next/server";
import { getAuthenticatedWorkspaceId } from "@/lib/auth";
import {
  createSupabaseServerClient,
  SupabaseConfigError,
} from "@/lib/supabase-server";
import type {
  Category,
  Goal,
  GoalEntry,
  SharedTransaction,
  Wallet,
  WalletAdjustment,
  WalletBalance,
  Workspace,
  WorkspaceBundle,
} from "@/types/tinkyu";

const BUNDLE_TRANSACTION_LIMIT = 20_000;
const BUNDLE_GOAL_ENTRY_LIMIT = 5_000;
const BUNDLE_WALLET_ADJUSTMENT_LIMIT = 5_000;

export const DEFAULT_CATEGORIES: Array<{
  name: string;
  kind: Category["kind"];
  icon: Category["icon"];
  color: string;
  sort_order: number;
}> = [
  { name: "Makan & Minum", kind: "expense", icon: "food", color: "#15803D", sort_order: 1 },
  { name: "Transportasi", kind: "expense", icon: "transport", color: "#65A30D", sort_order: 2 },
  { name: "Belanja", kind: "expense", icon: "shopping", color: "#0D9488", sort_order: 3 },
  { name: "Tagihan & Rumah", kind: "expense", icon: "bills", color: "#0284C7", sort_order: 4 },
  { name: "Hiburan", kind: "expense", icon: "entertainment", color: "#CA8A04", sort_order: 5 },
  { name: "Lainnya", kind: "expense", icon: "other", color: "#64748B", sort_order: 6 },
];

export const DEFAULT_INCOME_CATEGORIES: typeof DEFAULT_CATEGORIES = [
  { name: "Gaji", kind: "income", icon: "other", color: "#15803D", sort_order: 1 },
  { name: "Bonus", kind: "income", icon: "other", color: "#65A30D", sort_order: 2 },
  { name: "Lainnya", kind: "income", icon: "other", color: "#64748B", sort_order: 3 },
];

export function handleApiError(error: unknown) {
  if (error instanceof SupabaseConfigError) {
    return NextResponse.json(
      {
        code: "SUPABASE_NOT_CONFIGURED",
        message: error.message,
        missing: error.missing,
      },
      { status: 503 }
    );
  }

  const message = error instanceof Error ? error.message : "Terjadi kesalahan pada server.";
  // PostgREST returns PGRST205 / 42P01 when tables in supabase/schema.sql have not been created yet.
  if (
    message.includes("PGRST205") ||
    message.includes("does not exist") ||
    message.includes("Could not find the table")
  ) {
    return NextResponse.json(
      {
        code: "SCHEMA_NOT_READY",
        message:
          "Skema database Tinkyu belum lengkap. Jalankan supabase/schema.sql untuk database baru, atau supabase/upgrade-wallets.sql untuk database yang sudah berisi data.",
      },
      { status: 503 }
    );
  }

  if (
    message.includes("Jenis mutasi goal") ||
    message.includes("Nominal harus lebih besar") ||
    message.includes("Nominal penarikan melebihi") ||
    message.includes("Goal tidak ditemukan")
  ) {
    return NextResponse.json({ code: "INVALID_INPUT", message }, { status: 400 });
  }

  console.error("[api] unhandled error", error);
  return NextResponse.json(
    { code: "INTERNAL_ERROR", message: "Terjadi kesalahan pada server. Coba lagi." },
    { status: 500 }
  );
}

export async function requireAuthenticatedWorkspace(): Promise<
  { workspaceId: string } | { response: NextResponse }
> {
  const workspaceId = await getAuthenticatedWorkspaceId();
  if (!workspaceId) {
    return {
      response: NextResponse.json(
        { code: "UNAUTHORIZED", message: "Sesi terkunci. Masukkan passcode ruang bersama." },
        { status: 401 }
      ),
    };
  }

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("workspaces")
    .select("id")
    .eq("id", workspaceId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) {
    return {
      response: NextResponse.json(
        { code: "UNAUTHORIZED", message: "Ruang kerja tidak ditemukan." },
        { status: 401 }
      ),
    };
  }

  return { workspaceId };
}

export async function fetchWorkspaceBundle(workspaceId: string): Promise<WorkspaceBundle> {
  const supabase = createSupabaseServerClient();

  const [wsRes, catRes, walletRes, adjRes, balanceRes, txRes, goalRes, entryRes] = await Promise.all([
    supabase
      .from("workspaces")
      .select("id, name, cycle_start_day, partner_a_avatar, partner_b_avatar, created_at, updated_at")
      .eq("id", workspaceId)
      .single(),
    supabase
      .from("categories")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("wallets")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("wallet_adjustments")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("occurred_at", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(BUNDLE_WALLET_ADJUSTMENT_LIMIT),
    supabase
      .from("wallet_balances")
      .select("wallet_id, balance")
      .eq("workspace_id", workspaceId),
    supabase
      .from("transactions")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("occurred_at", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(BUNDLE_TRANSACTION_LIMIT),
    supabase
      .from("goals")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false }),
    supabase
      .from("goal_entries")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("occurred_at", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(BUNDLE_GOAL_ENTRY_LIMIT),
  ]);

  if (wsRes.error) throw new Error(wsRes.error.message);
  if (catRes.error) throw new Error(catRes.error.message);
  if (walletRes.error) throw new Error(walletRes.error.message);
  if (adjRes.error) throw new Error(adjRes.error.message);
  if (balanceRes.error) throw new Error(balanceRes.error.message);
  if (txRes.error) throw new Error(txRes.error.message);
  if (goalRes.error) throw new Error(goalRes.error.message);
  if (entryRes.error) throw new Error(entryRes.error.message);

  return {
    workspace: wsRes.data as Workspace,
    categories: (catRes.data ?? []) as Category[],
    wallets: (walletRes.data ?? []) as Wallet[],
    walletAdjustments: (adjRes.data ?? []) as WalletAdjustment[],
    walletBalances: (balanceRes.data ?? []) as WalletBalance[],
    transactions: (txRes.data ?? []) as SharedTransaction[],
    goals: (goalRes.data ?? []) as Goal[],
    goalEntries: (entryRes.data ?? []) as GoalEntry[],
  };
}
