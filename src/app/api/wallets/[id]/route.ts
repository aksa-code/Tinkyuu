import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { handleApiError, requireAuthenticatedWorkspace } from "@/lib/workspace-service";
import { WALLET_ICON_KEYS, defaultWalletIcon } from "@/lib/wallets";
import type { WalletIconKey, WalletKind } from "@/types/tinkyu";

const WALLET_KINDS = new Set(["cash", "bank", "ewallet", "other"]);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuthenticatedWorkspace();
    if ("response" in auth) return auth.response;

    const { id } = await context.params;
    const body = (await request.json()) as {
      name?: string;
      kind?: string;
      icon?: string;
      color?: string;
      initial_balance?: number;
      include_in_total?: boolean;
    };

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };

    if (body.name !== undefined) {
      const name = body.name.trim();
      if (!name || name.length > 40) {
        return NextResponse.json(
          { message: "Nama dompet wajib diisi (maksimal 40 karakter)." },
          { status: 400 }
        );
      }
      updates.name = name;
    }

    if (body.kind !== undefined) {
      if (!WALLET_KINDS.has(body.kind)) {
        return NextResponse.json({ message: "Jenis dompet tidak valid." }, { status: 400 });
      }
      updates.kind = body.kind;
      if (body.icon === undefined) {
        updates.icon = defaultWalletIcon(body.kind as WalletKind);
      }
    }

    if (body.icon !== undefined) {
      if (!WALLET_ICON_KEYS.has(body.icon as WalletIconKey)) {
        return NextResponse.json({ message: "Ikon dompet tidak valid." }, { status: 400 });
      }
      updates.icon = body.icon;
    }

    if (body.color !== undefined) {
      if (!/^#[0-9A-Fa-f]{6}$/.test(body.color)) {
        return NextResponse.json({ message: "Warna dompet tidak valid." }, { status: 400 });
      }
      updates.color = body.color;
    }

    if (body.initial_balance !== undefined) {
      const initialBalance = Math.round(Number(body.initial_balance));
      if (!Number.isFinite(initialBalance) || initialBalance < 0) {
        return NextResponse.json(
          { message: "Saldo awal dompet harus berupa angka 0 atau lebih." },
          { status: 400 }
        );
      }
      updates.initial_balance = initialBalance;
    }

    if (body.include_in_total !== undefined) {
      updates.include_in_total = Boolean(body.include_in_total);
    }

    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase
      .from("wallets")
      .update(updates)
      .eq("id", id)
      .eq("workspace_id", auth.workspaceId)
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return NextResponse.json({ wallet: data });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuthenticatedWorkspace();
    if ("response" in auth) return auth.response;

    const { id } = await context.params;
    const supabase = createSupabaseServerClient();

    const { error } = await supabase
      .from("wallets")
      .delete()
      .eq("id", id)
      .eq("workspace_id", auth.workspaceId);

    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
