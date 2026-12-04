import { NextResponse } from "next/server";
import { CATEGORY_ICON_KEYS } from "@/lib/categories";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { handleApiError, requireAuthenticatedWorkspace } from "@/lib/workspace-service";

const MAX_CATEGORIES = 50;

const ALLOWED_ICONS = new Set<string>(CATEGORY_ICON_KEYS);

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedWorkspace();
    if ("response" in auth) return auth.response;

    const body = (await request.json()) as {
      name?: string;
      kind?: string;
      icon?: string;
      color?: string;
      monthly_limit?: number;
    };

    const name = (body.name ?? "").trim();
    if (!name || name.length > 40) {
      return NextResponse.json(
        { message: "Nama kategori wajib diisi (maksimal 40 karakter)." },
        { status: 400 }
      );
    }

    const kind = body.kind === "income" ? "income" : "expense";
    const icon = ALLOWED_ICONS.has(body.icon ?? "") ? body.icon! : "other";
    const color = /^#[0-9A-Fa-f]{6}$/.test(body.color ?? "") ? body.color! : "#15803D";
    const monthlyLimit =
      kind === "income" ? 0 : Math.max(0, Math.round(Number(body.monthly_limit ?? 0)));

    if (!Number.isFinite(monthlyLimit)) {
      return NextResponse.json({ message: "Batas anggaran tidak valid." }, { status: 400 });
    }

    const supabase = createSupabaseServerClient();
    const { count, error: countError } = await supabase
      .from("categories")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", auth.workspaceId);

    if (countError) throw new Error(countError.message);

    if ((count ?? 0) >= MAX_CATEGORIES) {
      return NextResponse.json(
        { message: `Maksimal ${MAX_CATEGORIES} kategori per ruang bersama.` },
        { status: 409 }
      );
    }

    const { data, error } = await supabase
      .from("categories")
      .insert({
        workspace_id: auth.workspaceId,
        name,
        kind,
        icon,
        color,
        monthly_limit: monthlyLimit,
        sort_order: (count ?? 0) + 1,
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return NextResponse.json({ category: data }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
