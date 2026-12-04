import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { handleApiError, requireAuthenticatedWorkspace } from "@/lib/workspace-service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuthenticatedWorkspace();
    if ("response" in auth) return auth.response;

    const { id } = await context.params;
    const body = (await request.json()) as {
      target_balance?: number;
      note?: string;
      occurred_at?: string;
    };

    const targetBalance = Math.round(Number(body.target_balance));
    if (!Number.isFinite(targetBalance)) {
      return NextResponse.json({ message: "Saldo aktual tidak valid." }, { status: 400 });
    }

    const occurredAt = (body.occurred_at ?? "").trim();
    if (occurredAt && !/^\d{4}-\d{2}-\d{2}$/.test(occurredAt)) {
      return NextResponse.json({ message: "Format tanggal tidak valid." }, { status: 400 });
    }

    const note = (body.note ?? "").trim().slice(0, 160);

    const supabase = createSupabaseServerClient();
    const { data: wallet, error: walletError } = await supabase
      .from("wallets")
      .select("id")
      .eq("id", id)
      .eq("workspace_id", auth.workspaceId)
      .maybeSingle();

    if (walletError) throw new Error(walletError.message);
    if (!wallet) {
      return NextResponse.json({ message: "Dompet tidak ditemukan." }, { status: 404 });
    }

    const { data: balanceRow, error: balanceError } = await supabase
      .from("wallet_balances")
      .select("balance")
      .eq("wallet_id", id)
      .eq("workspace_id", auth.workspaceId)
      .maybeSingle();

    if (balanceError) throw new Error(balanceError.message);
    if (!balanceRow) {
      return NextResponse.json({ message: "Saldo dompet tidak ditemukan." }, { status: 404 });
    }

    const currentBalance = Number(balanceRow.balance);
    const delta = targetBalance - currentBalance;
    if (delta === 0) {
      return NextResponse.json(
        { message: "Saldo dompet sudah sama dengan angka yang dimasukkan." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("wallet_adjustments")
      .insert({
        workspace_id: auth.workspaceId,
        wallet_id: id,
        amount_delta: delta,
        note,
        occurred_at: occurredAt || new Date().toISOString().slice(0, 10),
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return NextResponse.json({ adjustment: data, balance: targetBalance }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
