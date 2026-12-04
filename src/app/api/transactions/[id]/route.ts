import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { handleApiError, requireAuthenticatedWorkspace } from "@/lib/workspace-service";

const TRANSACTION_TYPES = new Set(["expense", "income", "transfer"]);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuthenticatedWorkspace();
    if ("response" in auth) return auth.response;

    const { id } = await context.params;
    const body = (await request.json()) as {
      type?: string;
      amount?: number;
      category_id?: string | null;
      wallet_id?: string | null;
      to_wallet_id?: string | null;
      occurred_at?: string;
      note?: string;
    };

    const supabase = createSupabaseServerClient();
    const { data: existing, error: fetchError } = await supabase
      .from("transactions")
      .select("*")
      .eq("id", id)
      .eq("workspace_id", auth.workspaceId)
      .maybeSingle();

    if (fetchError) throw new Error(fetchError.message);
    if (!existing) {
      return NextResponse.json({ message: "Transaksi tidak ditemukan." }, { status: 404 });
    }

    const nextType = body.type !== undefined ? body.type : existing.type;
    if (!TRANSACTION_TYPES.has(nextType)) {
      return NextResponse.json({ message: "Jenis transaksi tidak valid." }, { status: 400 });
    }

    const nextAmount = body.amount !== undefined ? Number(body.amount) : Number(existing.amount);
    if (!Number.isFinite(nextAmount) || nextAmount <= 0) {
      return NextResponse.json({ message: "Nominal harus lebih besar dari Rp 0." }, { status: 400 });
    }

    const nextOccurredAt =
      body.occurred_at !== undefined ? body.occurred_at.trim() : String(existing.occurred_at);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextOccurredAt)) {
      return NextResponse.json({ message: "Format tanggal tidak valid." }, { status: 400 });
    }

    const nextNote =
      body.note !== undefined ? body.note.trim().slice(0, 160) : String(existing.note ?? "");

    const nextWalletId =
      body.wallet_id !== undefined ? (body.wallet_id ?? "").trim() : String(existing.wallet_id ?? "");
    if (!nextWalletId) {
      return NextResponse.json({ message: "Pilih dompet untuk transaksi ini." }, { status: 400 });
    }

    const nextToWalletId =
      nextType === "transfer"
        ? body.to_wallet_id !== undefined
          ? (body.to_wallet_id ?? "").trim()
          : String(existing.to_wallet_id ?? "")
        : null;

    if (nextType === "transfer") {
      if (!nextToWalletId) {
        return NextResponse.json({ message: "Pilih dompet tujuan transfer." }, { status: 400 });
      }
      if (nextToWalletId === nextWalletId) {
        return NextResponse.json(
          { message: "Dompet asal dan dompet tujuan harus berbeda." },
          { status: 400 }
        );
      }
    }

    const nextCategoryId =
      nextType === "transfer"
        ? null
        : body.category_id !== undefined
          ? body.category_id || null
          : existing.category_id;

    const walletIds = nextToWalletId ? [nextWalletId, nextToWalletId] : [nextWalletId];
    const { data: walletRows, error: walletError } = await supabase
      .from("wallets")
      .select("id")
      .eq("workspace_id", auth.workspaceId)
      .in("id", walletIds);

    if (walletError) throw new Error(walletError.message);
    if ((walletRows?.length ?? 0) !== new Set(walletIds).size) {
      return NextResponse.json({ message: "Dompet tidak ditemukan di ruang bersama ini." }, { status: 400 });
    }

    if (nextCategoryId) {
      const { data: category, error: categoryError } = await supabase
        .from("categories")
        .select("id, kind")
        .eq("workspace_id", auth.workspaceId)
        .eq("id", nextCategoryId)
        .maybeSingle();

      if (categoryError) throw new Error(categoryError.message);
      if (!category) {
        return NextResponse.json({ message: "Kategori tidak ditemukan." }, { status: 400 });
      }
      if (category.kind !== nextType) {
        return NextResponse.json(
          { message: "Kategori tidak sesuai dengan jenis transaksi." },
          { status: 400 }
        );
      }
    }

    const { data, error } = await supabase
      .from("transactions")
      .update({
        type: nextType,
        amount: Math.round(nextAmount),
        category_id: nextCategoryId,
        wallet_id: nextWalletId,
        to_wallet_id: nextToWalletId,
        occurred_at: nextOccurredAt,
        note: nextNote,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("workspace_id", auth.workspaceId)
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return NextResponse.json({ transaction: data });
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
      .from("transactions")
      .delete()
      .eq("id", id)
      .eq("workspace_id", auth.workspaceId);

    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
