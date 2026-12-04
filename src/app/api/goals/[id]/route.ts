import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { handleApiError, requireAuthenticatedWorkspace } from "@/lib/workspace-service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuthenticatedWorkspace();
    if ("response" in auth) return auth.response;

    const { id } = await context.params;
    const body = (await request.json()) as {
      title?: string;
      target_amount?: number;
      target_date?: string | null;
      note?: string;
    };

    const supabase = createSupabaseServerClient();

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (body.title !== undefined) {
      const title = body.title.trim();
      if (!title || title.length > 60) {
        return NextResponse.json(
          { message: "Nama tujuan bersama wajib diisi (maksimal 60 karakter)." },
          { status: 400 }
        );
      }
      updates.title = title;
    }

    if (body.target_amount !== undefined) {
      const targetAmount = Number(body.target_amount);
      if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
        return NextResponse.json(
          { message: "Target dana harus lebih besar dari Rp 0." },
          { status: 400 }
        );
      }
      updates.target_amount = Math.round(targetAmount);
    }

    if (body.target_date !== undefined) {
      const targetDate = body.target_date ? body.target_date.trim() : null;
      if (targetDate && !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
        return NextResponse.json({ message: "Format tanggal target tidak valid." }, { status: 400 });
      }
      updates.target_date = targetDate;
    }

    if (body.note !== undefined) {
      updates.note = body.note.trim().slice(0, 160);
    }

    const { data, error } = await supabase
      .from("goals")
      .update(updates)
      .eq("id", id)
      .eq("workspace_id", auth.workspaceId)
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return NextResponse.json({ goal: data });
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
      .from("goals")
      .delete()
      .eq("id", id)
      .eq("workspace_id", auth.workspaceId);

    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
