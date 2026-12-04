import { NextResponse } from "next/server";
import { hashPasscode, setWorkspaceSession } from "@/lib/auth";
import { isValidPasscode } from "@/lib/passcode";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { DEFAULT_CATEGORIES, DEFAULT_INCOME_CATEGORIES, handleApiError } from "@/lib/workspace-service";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = await checkRateLimit(`setup:${ip}`, 5, 60 * 60 * 1000);
    if (!limit.allowed) {
      return rateLimitResponse(
        limit.retryAfterSeconds,
        "Terlalu banyak percobaan setup. Coba lagi nanti."
      );
    }

    const body = (await request.json()) as {
      passcode?: string;
      workspaceName?: string;
      setupToken?: string;
    };

    const isProduction = process.env.NODE_ENV === "production";
    const expectedSetupToken = process.env.TINKYU_SETUP_TOKEN?.trim();

    if (isProduction) {
      if (!expectedSetupToken) {
        return NextResponse.json(
          {
            code: "SETUP_DISABLED",
            message:
              "Setup production dinonaktifkan. Set TINKYU_SETUP_TOKEN di environment server terlebih dahulu.",
          },
          { status: 503 }
        );
      }
      if ((body.setupToken ?? "").trim() !== expectedSetupToken) {
        return NextResponse.json(
          { code: "SETUP_TOKEN_INVALID", message: "Token setup tidak valid." },
          { status: 403 }
        );
      }
    }

    const passcode = (body.passcode ?? "").trim();
    const workspaceName = (body.workspaceName ?? "").trim() || "Ruang Tinkyu";

    if (!isValidPasscode(passcode)) {
      return NextResponse.json(
        { message: "Passcode harus terdiri dari tepat 4 angka." },
        { status: 400 }
      );
    }

    const supabase = createSupabaseServerClient();
    const { data: existing, error: lookupError } = await supabase
      .from("workspaces")
      .select("id, passcode_hash")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (lookupError) throw new Error(lookupError.message);

    if (existing?.passcode_hash) {
      return NextResponse.json(
        { message: "Passcode ruang bersama sudah dibuat sebelumnya. Silakan masuk." },
        { status: 409 }
      );
    }

    const passcodeHash = hashPasscode(passcode);
    let workspaceId = existing?.id;

    if (workspaceId) {
      const { error: updateError } = await supabase
        .from("workspaces")
        .update({ name: workspaceName, passcode_hash: passcodeHash, updated_at: new Date().toISOString() })
        .eq("id", workspaceId);
      if (updateError) throw new Error(updateError.message);
    } else {
      const { data: created, error: insertError } = await supabase
        .from("workspaces")
        .insert({
          name: workspaceName,
          passcode_hash: passcodeHash,
          cycle_start_day: 1,
        })
        .select("id")
        .single();

      if (insertError) {
        if (insertError.code === "23505") {
          return NextResponse.json(
            { message: "Ruang bersama sudah dibuat. Silakan masuk." },
            { status: 409 }
          );
        }
        throw new Error(insertError.message);
      }
      workspaceId = created.id as string;
    }

    const { count: categoryCount, error: countError } = await supabase
      .from("categories")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId);

    if (countError) throw new Error(countError.message);

    if ((categoryCount ?? 0) === 0) {
      const { error: catError } = await supabase.from("categories").insert(
        DEFAULT_CATEGORIES.map((item) => ({
          workspace_id: workspaceId,
          name: item.name,
          kind: item.kind,
          icon: item.icon,
          color: item.color,
          monthly_limit: 0,
          sort_order: item.sort_order,
        }))
      );
      if (catError) throw new Error(catError.message);
    }

    const { count: incomeCategoryCount, error: incomeCountError } = await supabase
      .from("categories")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("kind", "income");

    if (incomeCountError) throw new Error(incomeCountError.message);

    if ((incomeCategoryCount ?? 0) === 0) {
      const { error: incomeCatError } = await supabase.from("categories").insert(
        DEFAULT_INCOME_CATEGORIES.map((item) => ({
          workspace_id: workspaceId,
          name: item.name,
          kind: item.kind,
          icon: item.icon,
          color: item.color,
          monthly_limit: 0,
          sort_order: item.sort_order,
        }))
      );
      if (incomeCatError) throw new Error(incomeCatError.message);
    }

    await setWorkspaceSession(workspaceId);
    return NextResponse.json({ ok: true, workspaceId });
  } catch (err) {
    return handleApiError(err);
  }
}
