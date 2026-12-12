import { NextRequest, NextResponse } from "next/server";
import { put, list, del } from "@vercel/blob";
import fs from "fs/promises";
import path from "path";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const BLOB_PATH = "docset-workspace/state.json";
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

async function readState(): Promise<CloudWorkspaceState> {
  if (hasBlobToken()) {
    try {
      const result = await list({ prefix: BLOB_PATH, limit: 5 });
      const exact =
        result.blobs.find((b) => b.pathname === BLOB_PATH) || result.blobs[0];
      if (!exact) return { ...EMPTY_STATE };

      const separator = exact.url.includes("?") ? "&" : "?";
      const resp = await fetch(`${exact.url}${separator}cb=${Date.now()}`, {
        cache: "no-store",
      });
      if (!resp.ok) return { ...EMPTY_STATE };
      const parsed = await resp.json();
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
    } catch (err) {
      console.error("Vercel Blob read error:", err);
      return { ...EMPTY_STATE };
    }
  }

  // Local dev fallback when BLOB_READ_WRITE_TOKEN is not set locally
  try {
    const raw = await fs.readFile(LOCAL_FALLBACK_FILE, "utf8");
    const parsed = JSON.parse(raw);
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
  } catch {
    return { ...EMPTY_STATE };
  }
}

async function writeState(state: CloudWorkspaceState): Promise<void> {
  const payload = JSON.stringify(state);
  if (hasBlobToken()) {
    await put(BLOB_PATH, payload, {
      access: "public",
      contentType: "application/json",
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 0,
    });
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
    const current = await readState();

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
      updatedAt: Date.now(),
    };

    await writeState(nextState);

    return NextResponse.json(
      {
        ok: true,
        updatedAt: nextState.updatedAt,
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
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to save workspace" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    if (hasBlobToken()) {
      const result = await list({ prefix: BLOB_PATH, limit: 10 });
      if (result.blobs.length > 0) {
        await del(result.blobs.map((b) => b.url));
      }
    } else {
      await fs.unlink(LOCAL_FALLBACK_FILE).catch(() => {});
    }
    return NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: any) {
    console.error("Workspace DELETE error:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to reset workspace" },
      { status: 500 }
    );
  }
}
