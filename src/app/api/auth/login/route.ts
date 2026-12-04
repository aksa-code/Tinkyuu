import { NextResponse } from "next/server";
import { setWorkspaceSession, verifyPasscode } from "@/lib/auth";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
  resetRateLimit,
} from "@/lib/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { handleApiError } from "@/lib/workspace-service";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rateLimitKey = `login:${ip}`;
    const limit = await checkRateLimit(rateLimitKey, 5, 15 * 60 * 1000);
    if (!limit.allowed) {
      return rateLimitResponse(
        limit.retryAfterSeconds,
        "Terlalu banyak percobaan masuk. Coba lagi nanti."
      );
    }

    const body = (await request.json()) as { passcode?: string };
    const passcode = (body.passcode ?? "").trim();

    if (!passcode) {
      return NextResponse.json({ message: "Masukkan passcode ruang bersama." }, { status: 400 });
    }

    const supabase = createSupabaseServerClient();
    const { data: workspace, error } = await supabase
      .from("workspaces")
      .select("id, passcode_hash")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error) throw new Error(error.message);

    if (!workspace?.passcode_hash) {
      return NextResponse.json(
        { message: "Passcode belum diatur. Buat passcode ruang bersama terlebih dahulu." },
        { status: 400 }
      );
    }

    // Global per-workspace limit, so rotating IPs cannot multiply attempts.
    const workspaceLimitKey = `login:workspace:${workspace.id}`;
    const workspaceLimit = await checkRateLimit(workspaceLimitKey, 20, 15 * 60 * 1000);
    if (!workspaceLimit.allowed) {
      return rateLimitResponse(
        workspaceLimit.retryAfterSeconds,
        "Terlalu banyak percobaan masuk untuk ruang ini. Coba lagi nanti."
      );
    }

    const isValid = verifyPasscode(passcode, workspace.passcode_hash as string);
    if (!isValid) {
      return NextResponse.json({ message: "Passcode tidak sesuai. Coba periksa kembali." }, { status: 401 });
    }

    await resetRateLimit(rateLimitKey);
    await resetRateLimit(workspaceLimitKey);
    await setWorkspaceSession(workspace.id as string);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
