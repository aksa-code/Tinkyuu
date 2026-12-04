import { NextResponse } from "next/server";
import { getAuthenticatedWorkspaceId } from "@/lib/auth";
import { createSupabaseServerClient, getSupabaseConfigStatus } from "@/lib/supabase-server";
import { handleApiError } from "@/lib/workspace-service";

const REQUIRED_TABLES = [
  "categories",
  "wallets",
  "wallet_adjustments",
  "wallet_balances",
  "transactions",
  "goals",
  "goal_entries",
] as const;

export async function GET() {
  const setupProtected =
    process.env.NODE_ENV === "production" && Boolean(process.env.TINKYU_SETUP_TOKEN?.trim());
  const config = getSupabaseConfigStatus();
  if (!config.configured) {
    return NextResponse.json({
      configured: false,
      missing: config.missing,
      schemaReady: false,
      initialized: false,
      authenticated: false,
      setupProtected,
    });
  }

  try {
    const supabase = createSupabaseServerClient();

    const [workspaceRes, ...tableRes] = await Promise.all([
      supabase
        .from("workspaces")
        .select("id, name, passcode_hash")
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle(),
      ...REQUIRED_TABLES.map((table) =>
        supabase
          .from(table)
          .select(table === "wallet_balances" ? "wallet_id" : "id", { head: true })
          .limit(1)
      ),
    ]);

    const schemaError =
      workspaceRes.error ?? tableRes.find((result) => result.error)?.error ?? null;

    if (schemaError) {
      return NextResponse.json({
        configured: true,
        missing: [],
        schemaReady: false,
        initialized: false,
        authenticated: false,
        setupProtected,
        code: "SCHEMA_NOT_READY",
        message:
          "Skema database Tinkyu belum lengkap. Jalankan supabase/schema.sql untuk database baru, atau supabase/upgrade-wallets.sql untuk database yang sudah berisi data.",
      });
    }

    const workspace = workspaceRes.data;
    const initialized = Boolean(workspace?.passcode_hash);
    const sessionWorkspaceId = await getAuthenticatedWorkspaceId();
    const authenticated = Boolean(
      initialized && workspace && sessionWorkspaceId && sessionWorkspaceId === workspace.id
    );

    return NextResponse.json({
      configured: true,
      missing: [],
      schemaReady: true,
      initialized,
      authenticated,
      workspaceName: workspace?.name ?? "Ruang Tinkyu",
      setupProtected,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
