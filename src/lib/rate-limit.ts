import { NextResponse } from "next/server";
import { createSupabaseServerClient, SupabaseConfigError } from "./supabase-server";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
const MAX_LOCAL_BUCKETS = 5000;

let databaseLimiterUnavailableUntil = 0;

export function getClientIp(request: Request): string {
  // When deployed behind a trusted proxy (Vercel, Cloudflare, an ingress), these
  // headers are overwritten at the edge. Never expose the app directly to the
  // internet without stripping client-supplied forwarding headers.
  const vercelIp = request.headers.get("x-vercel-forwarded-for");
  if (vercelIp) {
    const first = vercelIp.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    // The right-most entry is the hop added by the nearest proxy, not the
    // client-controlled left-most entry.
    const chain = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const nearest = chain[chain.length - 1];
    if (nearest) return nearest;
  }

  return "unknown";
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

function checkLocalRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();

  if (buckets.size > MAX_LOCAL_BUCKETS) {
    for (const [bucketKey, bucket] of buckets) {
      if (now >= bucket.resetAt) buckets.delete(bucketKey);
    }
  }

  const bucket = buckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (bucket.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }

  bucket.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

async function checkDatabaseRateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult | null> {
  if (Date.now() < databaseLimiterUnavailableUntil) return null;

  try {
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase.rpc("consume_rate_limit", {
      p_key: key,
      p_limit: limit,
      p_window_ms: windowMs,
    });

    if (error) throw new Error(error.message);

    const row = Array.isArray(data) ? data[0] : data;
    if (!row || typeof row.allowed !== "boolean") {
      throw new Error("consume_rate_limit returned no rows");
    }

    return {
      allowed: row.allowed,
      retryAfterSeconds: Number(row.retry_after_seconds) || 0,
    };
  } catch (error) {
    if (error instanceof SupabaseConfigError) {
      databaseLimiterUnavailableUntil = Number.POSITIVE_INFINITY;
      return null;
    }

    const message = error instanceof Error ? error.message : String(error);
    const missingSchema =
      message.includes("does not exist") ||
      message.includes("Could not find the function") ||
      message.includes("schema cache");

    if (missingSchema) {
      databaseLimiterUnavailableUntil = Number.POSITIVE_INFINITY;
      console.warn(
        "[rate-limit] Database limiter disabled. Jalankan supabase/rate-limit.sql agar batas berlaku lintas instance."
      );
    } else {
      databaseLimiterUnavailableUntil = Date.now() + 60_000;
      console.error("[rate-limit] Database check failed, using local limiter.", message);
    }

    return null;
  }
}

export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  const remote = await checkDatabaseRateLimit(key, limit, windowMs);
  return remote ?? checkLocalRateLimit(key, limit, windowMs);
}

export async function resetRateLimit(key: string): Promise<void> {
  buckets.delete(key);
  if (Date.now() < databaseLimiterUnavailableUntil) return;

  try {
    const supabase = createSupabaseServerClient();
    await supabase.from("rate_limits").delete().eq("key", key);
  } catch {
    // A failed reset must not block a successful login.
  }
}

export function rateLimitResponse(retryAfterSeconds: number, message: string): NextResponse {
  return NextResponse.json(
    { code: "RATE_LIMITED", message },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
  );
}
