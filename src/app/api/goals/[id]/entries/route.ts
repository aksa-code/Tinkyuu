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
      entry_type?: "deposit" | "withdraw";
      amount?: number;
      occurred_at?: string;
      note?: string;
    };

    if (body.entry_type !== "deposit" && body.entry_type !== "withdraw") {
      return NextResponse.json({ message: "Jenis mutasi goal tidak valid." }, { status: 400 });
    }

    const amount = Math.round(Number(body.amount));
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ message: "Nominal harus lebih besar dari Rp 0." }, { status: 400 });
    }

    const occurredAt = (body.occurred_at ?? "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(occurredAt)) {
      return NextResponse.json({ message: "Format tanggal tidak valid." }, { status: 400 });
    }

    const note = (body.note ?? "").trim().slice(0, 160);
    const supabase = createSupabaseServerClient();

    const { data: goal, error } = await supabase
      .rpc("add_goal_entry", {
        p_workspace_id: auth.workspaceId,
        p_goal_id: id,
        p_entry_type: body.entry_type,
        p_amount: amount,
        p_note: note,
        p_occurred_at: occurredAt,
      })
      .single();

    if (error) throw new Error(error.message);

    return NextResponse.json({ goal }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
