import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { handleApiError, requireAuthenticatedWorkspace } from "@/lib/workspace-service";

const MAX_GOALS = 100;

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedWorkspace();
    if ("response" in auth) return auth.response;

    const body = (await request.json()) as {
      title?: string;
      target_amount?: number;
      target_date?: string | null;
      note?: string;
    };

    const title = (body.title ?? "").trim();
    if (!title || title.length > 60) {
      return NextResponse.json(
        { message: "Nama tujuan bersama wajib diisi (maksimal 60 karakter)." },
        { status: 400 }
      );
    }

    const targetAmount = Number(body.target_amount);
    if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
      return NextResponse.json(
        { message: "Target dana harus lebih besar dari Rp 0." },
        { status: 400 }
      );
    }

    const targetDate = body.target_date ? body.target_date.trim() : null;
    if (targetDate && !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      return NextResponse.json({ message: "Format tanggal target tidak valid." }, { status: 400 });
    }

    const note = (body.note ?? "").trim().slice(0, 160);

    const supabase = createSupabaseServerClient();
    const { count, error: countError } = await supabase
      .from("goals")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", auth.workspaceId);

    if (countError) throw new Error(countError.message);

    if ((count ?? 0) >= MAX_GOALS) {
      return NextResponse.json(
        { message: `Maksimal ${MAX_GOALS} goal per ruang bersama.` },
        { status: 409 }
      );
    }

    const { data, error } = await supabase
      .from("goals")
      .insert({
        workspace_id: auth.workspaceId,
        title,
        target_amount: Math.round(targetAmount),
        current_amount: 0,
        target_date: targetDate,
        note,
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return NextResponse.json({ goal: data }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
