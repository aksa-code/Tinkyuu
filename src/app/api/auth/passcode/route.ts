import { NextResponse } from "next/server";
import { hashPasscode, verifyPasscode } from "@/lib/auth";
import { isValidPasscode } from "@/lib/passcode";
import { checkRateLimit, rateLimitResponse, resetRateLimit } from "@/lib/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { handleApiError, requireAuthenticatedWorkspace } from "@/lib/workspace-service";

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedWorkspace();
    if ("response" in auth) return auth.response;

    const rateLimitKey = `passcode:${auth.workspaceId}`;
    const limit = await checkRateLimit(rateLimitKey, 5, 15 * 60 * 1000);
    if (!limit.allowed) {
      return rateLimitResponse(
        limit.retryAfterSeconds,
        "Terlalu banyak percobaan ubah passcode. Coba lagi nanti."
      );
    }

    const body = (await request.json()) as {
      currentPasscode?: string;
      newPasscode?: string;
    };

    const currentPasscode = (body.currentPasscode ?? "").trim();
    const newPasscode = (body.newPasscode ?? "").trim();

    if (!currentPasscode) {
      return NextResponse.json({ message: "Passcode saat ini wajib diisi." }, { status: 400 });
    }
    if (!isValidPasscode(newPasscode)) {
      return NextResponse.json(
        { message: "Passcode baru harus terdiri dari 4 sampai 20 angka." },
        { status: 400 }
      );
    }

    const supabase = createSupabaseServerClient();
    const { data: workspace, error } = await supabase
      .from("workspaces")
      .select("id, passcode_hash")
      .eq("id", auth.workspaceId)
      .single();

    if (error) throw new Error(error.message);

    if (!workspace?.passcode_hash || !verifyPasscode(currentPasscode, workspace.passcode_hash)) {
      return NextResponse.json({ message: "Passcode saat ini tidak cocok." }, { status: 401 });
    }

    const { error: updateError } = await supabase
      .from("workspaces")
      .update({
        passcode_hash: hashPasscode(newPasscode),
        updated_at: new Date().toISOString(),
      })
      .eq("id", auth.workspaceId);

    if (updateError) throw new Error(updateError.message);
    await resetRateLimit(rateLimitKey);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
