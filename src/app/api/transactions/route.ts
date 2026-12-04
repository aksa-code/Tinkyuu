import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { handleApiError, requireAuthenticatedWorkspace } from "@/lib/workspace-service";

const TRANSACTION_TYPES = new Set(["expense", "income", "transfer"]);

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedWorkspace();
    if ("response" in auth) return auth.response;

    const body = (await request.json()) as {
      type?: string;
      amount?: number;
      category_id?: string | null;
      wallet_id?: string | null;
      to_wallet_id?: string | null;
      occurred_at?: string;
      note?: string;
    };

    if (!body.type || !TRANSACTION_TYPES.has(body.type)) {
      return NextResponse.json({ message: "Jenis transaksi tidak valid." }, { status: 400 });
    }
    const type = body.type as "expense" | "income" | "transfer";

    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ message: "Nominal harus lebih besar dari Rp 0." }, { status: 400 });
    }

    const occurredAt = (body.occurred_at ?? "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(occurredAt)) {
      return NextResponse.json({ message: "Format tanggal tidak valid." }, { status: 400 });
    }

    const walletId = (body.wallet_id ?? "").trim();
    if (!walletId) {
      return NextResponse.json({ message: "Pilih dompet untuk transaksi ini." }, { status: 400 });
    }

    const toWalletId = type === "transfer" ? (body.to_wallet_id ?? "").trim() : null;
    if (type === "transfer") {
      if (!toWalletId) {
        return NextResponse.json({ message: "Pilih dompet tujuan transfer." }, { status: 400 });
      }
      if (toWalletId === walletId) {
        return NextResponse.json(
          { message: "Dompet asal dan dompet tujuan harus berbeda." },
          { status: 400 }
        );
      }
    }

    const categoryId = type === "transfer" ? null : body.category_id || null;
    const note = (body.note ?? "").trim().slice(0, 160);

    const supabase = createSupabaseServerClient();
    const walletIds = toWalletId ? [walletId, toWalletId] : [walletId];
    const { data: walletRows, error: walletError } = await supabase
      .from("wallets")
      .select("id")
      .eq("workspace_id", auth.workspaceId)
      .in("id", walletIds);

    if (walletError) throw new Error(walletError.message);
    if ((walletRows?.length ?? 0) !== new Set(walletIds).size) {
      return NextResponse.json({ message: "Dompet tidak ditemukan di ruang bersama ini." }, { status: 400 });
    }

    if (categoryId) {
      const { data: category, error: categoryError } = await supabase
        .from("categories")
        .select("id, kind")
        .eq("workspace_id", auth.workspaceId)
        .eq("id", categoryId)
        .maybeSingle();

      if (categoryError) throw new Error(categoryError.message);
      if (!category) {
        return NextResponse.json({ message: "Kategori tidak ditemukan." }, { status: 400 });
      }
      if (category.kind !== type) {
        return NextResponse.json(
          { message: "Kategori tidak sesuai dengan jenis transaksi." },
          { status: 400 }
        );
      }
    }

    const { data, error } = await supabase
      .from("transactions")
      .insert({
        workspace_id: auth.workspaceId,
        type,
        amount: Math.round(amount),
        category_id: categoryId,
        wallet_id: walletId,
        to_wallet_id: toWalletId,
        occurred_at: occurredAt,
        note,
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return NextResponse.json({ transaction: data }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
