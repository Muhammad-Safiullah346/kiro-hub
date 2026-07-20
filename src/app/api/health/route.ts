import { NextResponse } from "next/server";

/**
 * Liveness/health endpoint for runtime verification and uptime checks.
 * Intentionally does no I/O so it always reflects process health.
 */
export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "kiro-hub",
    timestamp: new Date().toISOString(),
  });
}
