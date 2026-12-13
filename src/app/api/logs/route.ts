import { NextRequest, NextResponse } from "next/server";
import {
  getActiveLogs,
  appendLogs,
  clearLogsDb,
  LOG_RETENTION_MS,
} from "@/lib/server-logs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const logs = await getActiveLogs();
    return NextResponse.json(
      {
        ok: true,
        retentionHours: LOG_RETENTION_MS / (60 * 60 * 1000),
        count: logs.length,
        logs,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to load logs", logs: [] },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const rawList = Array.isArray(body?.entries)
      ? body.entries
      : body?.action || body?.message
      ? [body]
      : [];

    if (rawList.length === 0) {
      return NextResponse.json(
        { ok: false, error: "No log entry provided" },
        { status: 400 }
      );
    }

    const sanitized = rawList.slice(0, 25).map((e: any) => ({
      level: ["info", "warn", "error"].includes(e?.level) ? e.level : "info",
      category: [
        "upload",
        "sync",
        "voice",
        "prompt",
        "document",
        "pdf",
        "settings",
        "system",
      ].includes(e?.category)
        ? e.category
        : "system",
      action: String(e?.action || "event"),
      message: String(e?.message || ""),
      details:
        e?.details && typeof e.details === "object" ? e.details : undefined,
      device: e?.device ? String(e.device) : undefined,
      source: "client" as const,
    }));

    const logs = await appendLogs(sanitized);
    return NextResponse.json(
      { ok: true, count: logs.length },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to save log" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    await clearLogsDb();
    return NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to clear logs" },
      { status: 500 }
    );
  }
}
