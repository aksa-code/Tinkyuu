import { NextResponse } from "next/server";
import { verifyPasscode } from "@/lib/auth";
import { checkRateLimit, rateLimitResponse, resetRateLimit } from "@/lib/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { handleApiError, requireAuthenticatedWorkspace } from "@/lib/workspace-service";

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedWorkspace();
    if ("response" in auth) return auth.response;

    const rateLimitKey = `reset:${auth.workspaceId}`;
    const limit = await checkRateLimit(rateLimitKey, 3, 60 * 60 * 1000);
    if (!limit.allowed) {
      return rateLimitResponse(
        limit.retryAfterSeconds,
        "Terlalu banyak percobaan reset. Coba lagi nanti."
      );
    }

    const body = (await request.json()) as { passcode?: string };
    const passcode = (body.passcode ?? "").trim();

    if (!passcode) {
      return NextResponse.json(
        { message: "Masukkan passcode ruang bersama untuk mengonfirmasi reset data." },
        { status: 400 }
      );
    }

    const supabase = createSupabaseServerClient();
    const { data: workspace, error: wsError } = await supabase
      .from("workspaces")
      .select("passcode_hash")
      .eq("id", auth.workspaceId)
      .single();

    if (wsError) throw new Error(wsError.message);
    if (!workspace?.passcode_hash || !verifyPasscode(passcode, workspace.passcode_hash)) {
      return NextResponse.json({ message: "Passcode tidak sesuai." }, { status: 401 });
    }

    const [delEntries, delGoals, delTx, delAdjustments, resetWallets, resetCats] =
      await Promise.all([
        supabase.from("goal_entries").delete().eq("workspace_id", auth.workspaceId),
        supabase.from("goals").delete().eq("workspace_id", auth.workspaceId),
        supabase.from("transactions").delete().eq("workspace_id", auth.workspaceId),
        supabase.from("wallet_adjustments").delete().eq("workspace_id", auth.workspaceId),
        supabase
          .from("wallets")
          .update({ initial_balance: 0 })
          .eq("workspace_id", auth.workspaceId),
        supabase
          .from("categories")
          .update({ monthly_limit: 0 })
          .eq("workspace_id", auth.workspaceId),
      ]);

    if (delEntries.error) throw new Error(delEntries.error.message);
    if (delGoals.error) throw new Error(delGoals.error.message);
    if (delTx.error) throw new Error(delTx.error.message);
    if (delAdjustments.error) throw new Error(delAdjustments.error.message);
    if (resetWallets.error) throw new Error(resetWallets.error.message);
    if (resetCats.error) throw new Error(resetCats.error.message);

    await resetRateLimit(rateLimitKey);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
