import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import {
  fetchWorkspaceBundle,
  handleApiError,
  requireAuthenticatedWorkspace,
} from "@/lib/workspace-service";

const MAX_AVATAR_CHARS = 150_000;

function validateAvatar(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string") throw new Error("Format foto profil tidak valid.");
  if (!value.startsWith("data:image/")) {
    throw new Error("Foto profil harus berupa berkas gambar yang valid.");
  }
  if (value.length > MAX_AVATAR_CHARS) {
    throw new Error("Ukuran foto profil terlalu besar setelah kompresi.");
  }
  return value;
}

export async function GET() {
  try {
    const auth = await requireAuthenticatedWorkspace();
    if ("response" in auth) return auth.response;

    const bundle = await fetchWorkspaceBundle(auth.workspaceId);
    return NextResponse.json(bundle);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAuthenticatedWorkspace();
    if ("response" in auth) return auth.response;

    const body = (await request.json()) as {
      name?: string;
      cycle_start_day?: number;
      partner_a_avatar?: string | null;
      partner_b_avatar?: string | null;
    };

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (body.name !== undefined) {
      const trimmed = body.name.trim();
      if (!trimmed || trimmed.length > 60) {
        return NextResponse.json(
          { message: "Nama ruang bersama harus diisi (maksimal 60 karakter)." },
          { status: 400 }
        );
      }
      updates.name = trimmed;
    }

    if (body.cycle_start_day !== undefined) {
      const day = Number(body.cycle_start_day);
      if (!Number.isInteger(day) || day < 1 || day > 28) {
        return NextResponse.json(
          { message: "Tanggal awal siklus anggaran harus antara 1 sampai 28." },
          { status: 400 }
        );
      }
      updates.cycle_start_day = day;
    }

    try {
      const avatarA = validateAvatar(body.partner_a_avatar);
      if (avatarA !== undefined) updates.partner_a_avatar = avatarA;
      const avatarB = validateAvatar(body.partner_b_avatar);
      if (avatarB !== undefined) updates.partner_b_avatar = avatarB;
    } catch (validationErr) {
      return NextResponse.json(
        { message: validationErr instanceof Error ? validationErr.message : "Foto tidak valid." },
        { status: 400 }
      );
    }

    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase
      .from("workspaces")
      .update(updates)
      .eq("id", auth.workspaceId)
      .select("id, name, cycle_start_day, partner_a_avatar, partner_b_avatar, created_at, updated_at")
      .single();

    if (error) throw new Error(error.message);
    return NextResponse.json({ workspace: data });
  } catch (err) {
    return handleApiError(err);
  }
}
