import { NextResponse } from "next/server";
import { CATEGORY_ICON_KEYS, isDefaultCategory } from "@/lib/categories";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { handleApiError, requireAuthenticatedWorkspace } from "@/lib/workspace-service";

const ALLOWED_ICONS = new Set<string>(CATEGORY_ICON_KEYS);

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
      icon?: string;
      color?: string;
      monthly_limit?: number;
    };

    const updates: Record<string, unknown> = {};

    if (body.name !== undefined) {
      const name = body.name.trim();
      if (!name || name.length > 40) {
        return NextResponse.json(
          { message: "Nama kategori wajib diisi (maksimal 40 karakter)." },
          { status: 400 }
        );
      }
      updates.name = name;
    }

    if (body.icon !== undefined && ALLOWED_ICONS.has(body.icon)) {
      updates.icon = body.icon;
    }

    if (body.color !== undefined && /^#[0-9A-Fa-f]{6}$/.test(body.color)) {
      updates.color = body.color;
    }

    if (body.monthly_limit !== undefined) {
      const limit = Number(body.monthly_limit);
      if (!Number.isFinite(limit) || limit < 0) {
        return NextResponse.json({ message: "Batas anggaran tidak valid." }, { status: 400 });
      }
      updates.monthly_limit = Math.round(limit);
    }

    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase
      .from("categories")
      .update(updates)
      .eq("id", id)
      .eq("workspace_id", auth.workspaceId)
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return NextResponse.json({ category: data });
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
    const { data: category, error: findError } = await supabase
      .from("categories")
      .select("id, name, kind")
      .eq("id", id)
      .eq("workspace_id", auth.workspaceId)
      .maybeSingle();

    if (findError) throw new Error(findError.message);
    if (!category) {
      return NextResponse.json({ message: "Kategori tidak ditemukan." }, { status: 404 });
    }
    if (isDefaultCategory(category)) {
      return NextResponse.json(
        { message: "Kategori bawaan tidak bisa dihapus." },
        { status: 409 }
      );
    }

    const { error } = await supabase
      .from("categories")
      .delete()
      .eq("id", id)
      .eq("workspace_id", auth.workspaceId);

    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
