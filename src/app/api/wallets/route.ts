import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { handleApiError, requireAuthenticatedWorkspace } from "@/lib/workspace-service";
import { WALLET_ICON_KEYS, defaultWalletIcon } from "@/lib/wallets";
import type { WalletIconKey, WalletKind } from "@/types/tinkyu";

const MAX_WALLETS = 30;
const WALLET_KINDS = new Set(["cash", "bank", "ewallet", "other"]);

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedWorkspace();
    if ("response" in auth) return auth.response;

    const body = (await request.json()) as {
      name?: string;
      kind?: string;
      icon?: string;
      color?: string;
      initial_balance?: number;
      include_in_total?: boolean;
    };

    const name = (body.name ?? "").trim();
    if (!name || name.length > 40) {
      return NextResponse.json(
        { message: "Nama dompet wajib diisi (maksimal 40 karakter)." },
        { status: 400 }
      );
    }

    const kind: WalletKind = WALLET_KINDS.has(body.kind ?? "")
      ? (body.kind as WalletKind)
      : "cash";
    const icon: WalletIconKey = WALLET_ICON_KEYS.has(body.icon as WalletIconKey)
      ? (body.icon as WalletIconKey)
      : defaultWalletIcon(kind);
    const color = /^#[0-9A-Fa-f]{6}$/.test(body.color ?? "") ? body.color! : "#15803D";
    const initialBalance = Math.round(Number(body.initial_balance ?? 0));
    if (!Number.isFinite(initialBalance) || initialBalance < 0) {
      return NextResponse.json(
        { message: "Saldo awal dompet harus berupa angka 0 atau lebih." },
        { status: 400 }
      );
    }

    const includeInTotal = body.include_in_total !== false;

    const supabase = createSupabaseServerClient();
    const { count, error: countError } = await supabase
      .from("wallets")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", auth.workspaceId);

    if (countError) throw new Error(countError.message);
    if ((count ?? 0) >= MAX_WALLETS) {
      return NextResponse.json(
        { message: `Maksimal ${MAX_WALLETS} dompet per ruang bersama.` },
        { status: 409 }
      );
    }

    const { data, error } = await supabase
      .from("wallets")
      .insert({
        workspace_id: auth.workspaceId,
        name,
        kind,
        icon,
        color,
        initial_balance: initialBalance,
        include_in_total: includeInTotal,
        sort_order: (count ?? 0) + 1,
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return NextResponse.json({ wallet: data }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
