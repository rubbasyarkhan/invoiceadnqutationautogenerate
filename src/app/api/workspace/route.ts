import { NextRequest, NextResponse } from "next/server";
import { put, list, del } from "@vercel/blob";
import fs from "fs/promises";
import path from "path";
import { recordServerLog } from "@/lib/server-logs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Use immutable versioned blobs under this prefix so every write gets a brand-new
// URL and NEVER hits Vercel Blob's 60-second edge cache on overwritten paths.
const BLOB_PREFIX = "docset-workspace/state";
const LOCAL_FALLBACK_FILE = path.join("/tmp", "docset-workspace-state.json");

export interface CloudWorkspaceState {
  companies: any[];
  templates: any[];
  documents: any[];
  sequences: {
    quotation: number;
    invoice: number;
    dc: number;
  };
  updatedAt: number;
}

const EMPTY_STATE: CloudWorkspaceState = {
  companies: [],
  templates: [],
  documents: [],
  sequences: { quotation: 0, invoice: 0, dc: 0 },
  updatedAt: 0,
};

function hasBlobToken(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function normalizeState(parsed: any): CloudWorkspaceState {
  return {
    companies: Array.isArray(parsed?.companies) ? parsed.companies : [],
    templates: Array.isArray(parsed?.templates) ? parsed.templates : [],
    documents: Array.isArray(parsed?.documents) ? parsed.documents : [],
    sequences: {
      quotation: Math.max(0, Number(parsed?.sequences?.quotation) || 0),
      invoice: Math.max(0, Number(parsed?.sequences?.invoice) || 0),
      dc: Math.max(0, Number(parsed?.sequences?.dc) || 0),
    },
    updatedAt: Number(parsed?.updatedAt) || Date.now(),
  };
}

function extractVersionTimestamp(pathname: string, uploadedAt: Date): number {
  const m = pathname.match(/state-(\d{10,})-/);
  if (m) {
    const parsed = Number(m[1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return uploadedAt ? new Date(uploadedAt).getTime() : 0;
}

async function readState(): Promise<CloudWorkspaceState> {
  if (hasBlobToken()) {
    try {
      const result = await list({ prefix: BLOB_PREFIX, limit: 100 });
      if (!result.blobs.length) return { ...EMPTY_STATE };

      // Sort newest version first (by embedded timestamp, then uploadedAt)
      const sorted = [...result.blobs].sort((a, b) => {
        const ta = extractVersionTimestamp(a.pathname, a.uploadedAt);
        const tb = extractVersionTimestamp(b.pathname, b.uploadedAt);
        if (tb !== ta) return tb - ta;
        return b.pathname.localeCompare(a.pathname);
      });

      const latest = sorted[0];
      const separator = latest.url.includes("?") ? "&" : "?";
      const resp = await fetch(`${latest.url}${separator}cb=${Date.now()}`, {
        cache: "no-store",
      });
      if (!resp.ok) return { ...EMPTY_STATE };
      const parsed = await resp.json();
      return normalizeState(parsed);
    } catch (err) {
      console.error("Vercel Blob read error:", err);
      return { ...EMPTY_STATE };
    }
  }

  // Local dev fallback when BLOB_READ_WRITE_TOKEN is not set locally
  try {
    const raw = await fs.readFile(LOCAL_FALLBACK_FILE, "utf8");
    return normalizeState(JSON.parse(raw));
  } catch {
    return { ...EMPTY_STATE };
  }
}

async function writeState(state: CloudWorkspaceState): Promise<void> {
  const payload = JSON.stringify(state);
  if (hasBlobToken()) {
    const ts = state.updatedAt || Date.now();
    const rand = Math.random().toString(36).slice(2, 8);
    const versionedPath = `${BLOB_PREFIX}-${ts}-${rand}.json`;

    const created = await put(versionedPath, payload, {
      access: "public",
      contentType: "application/json",
      addRandomSuffix: false,
      allowOverwrite: false,
      cacheControlMaxAge: 0,
    });

    // Clean up older snapshots so the store stays lean without blocking or risking data loss
    try {
      const existing = await list({ prefix: BLOB_PREFIX, limit: 100 });
      const staleUrls = existing.blobs
        .filter((b) => b.url !== created.url)
        .map((b) => b.url);
      if (staleUrls.length > 0) {
        await del(staleUrls);
      }
    } catch (cleanupErr) {
      console.warn("Non-fatal blob cleanup warning:", cleanupErr);
    }
    return;
  }

  await fs.writeFile(LOCAL_FALLBACK_FILE, payload, "utf8");
}

export async function GET() {
  const state = await readState();
  return NextResponse.json(
    {
      ...state,
      cloudEnabled: hasBlobToken(),
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      },
    }
  );
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();

    // Only read existing state if the request is a partial patch
    const isFullSnapshot =
      Array.isArray(body?.companies) &&
      Array.isArray(body?.templates) &&
      Array.isArray(body?.documents);

    const current = isFullSnapshot ? EMPTY_STATE : await readState();
    const now = Date.now();

    const nextState: CloudWorkspaceState = {
      companies: Array.isArray(body?.companies)
        ? body.companies
        : current.companies,
      templates: Array.isArray(body?.templates)
        ? body.templates
        : current.templates,
      documents: Array.isArray(body?.documents)
        ? body.documents
        : current.documents,
      sequences: body?.sequences
        ? {
            quotation: Math.max(
              0,
              Number(body.sequences.quotation) || current.sequences.quotation
            ),
            invoice: Math.max(
              0,
              Number(body.sequences.invoice) || current.sequences.invoice
            ),
            dc: Math.max(0, Number(body.sequences.dc) || current.sequences.dc),
          }
        : current.sequences,
      updatedAt: now,
    };

    await writeState(nextState);

    await recordServerLog({
      level: "info",
      category: "sync",
      action: "workspace_put",
      message: `Saved workspace (${nextState.templates.length} templates, ${nextState.companies.length} companies, ${nextState.documents.length} docs)`,
      details: {
        templates: nextState.templates.length,
        companies: nextState.companies.length,
        documents: nextState.documents.length,
        sequences: nextState.sequences,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        updatedAt: nextState.updatedAt,
        counts: {
          companies: nextState.companies.length,
          templates: nextState.templates.length,
          documents: nextState.documents.length,
        },
        cloudEnabled: hasBlobToken(),
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        },
      }
    );
  } catch (err: any) {
    console.error("Workspace PUT error:", err);
    await recordServerLog({
      level: "error",
      category: "sync",
      action: "workspace_put_error",
      message: err?.message || "Failed to save workspace",
    });
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to save workspace" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    if (hasBlobToken()) {
      const result = await list({ prefix: BLOB_PREFIX, limit: 100 });
      if (result.blobs.length > 0) {
        await del(result.blobs.map((b) => b.url));
      }
    } else {
      await fs.unlink(LOCAL_FALLBACK_FILE).catch(() => {});
    }
    await recordServerLog({
      level: "warn",
      category: "settings",
      action: "workspace_reset",
      message: "Workspace data reset via DELETE /api/workspace",
    });
    return NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: any) {
    console.error("Workspace DELETE error:", err);
    await recordServerLog({
      level: "error",
      category: "settings",
      action: "workspace_reset_error",
      message: err?.message || "Failed to reset workspace",
    });
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to reset workspace" },
      { status: 500 }
    );
  }
}
