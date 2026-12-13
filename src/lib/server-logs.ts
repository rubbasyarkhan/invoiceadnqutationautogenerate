import { put, list, del } from "@vercel/blob";
import fs from "fs/promises";
import path from "path";

export type LogLevel = "info" | "warn" | "error";
export type LogCategory =
  | "upload"
  | "sync"
  | "voice"
  | "prompt"
  | "document"
  | "pdf"
  | "settings"
  | "system";

export interface AppLogEntry {
  id: string;
  timestamp: number;
  level: LogLevel;
  category: LogCategory;
  action: string;
  message: string;
  details?: Record<string, any>;
  device?: string;
  source?: "client" | "server";
}

// Strict 2-day (48-hour) retention window
export const LOG_RETENTION_MS = 2 * 24 * 60 * 60 * 1000;
const MAX_LOGS_KEPT = 500;
const LOG_BLOB_PREFIX = "docset-logs/logs";
const LOCAL_LOGS_FILE = path.join("/tmp", "docset-app-logs.json");

function hasBlobToken(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function extractVersionTs(pathname: string, uploadedAt: Date): number {
  const m = pathname.match(/logs-(\d{10,})-/);
  if (m) {
    const n = Number(m[1]);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return uploadedAt ? new Date(uploadedAt).getTime() : 0;
}

export function pruneExpiredLogs(entries: AppLogEntry[]): AppLogEntry[] {
  const cutoff = Date.now() - LOG_RETENTION_MS;
  return entries
    .filter(
      (e) =>
        e &&
        typeof e.timestamp === "number" &&
        e.timestamp >= cutoff
    )
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, MAX_LOGS_KEPT);
}

async function readRawLogs(): Promise<{
  entries: AppLogEntry[];
  hadExpired: boolean;
}> {
  let rawEntries: AppLogEntry[] = [];

  if (hasBlobToken()) {
    try {
      const result = await list({ prefix: LOG_BLOB_PREFIX, limit: 100 });
      if (result.blobs.length > 0) {
        const sorted = [...result.blobs].sort((a, b) => {
          const ta = extractVersionTs(a.pathname, a.uploadedAt);
          const tb = extractVersionTs(b.pathname, b.uploadedAt);
          if (tb !== ta) return tb - ta;
          return b.pathname.localeCompare(a.pathname);
        });
        const latest = sorted[0];
        const sep = latest.url.includes("?") ? "&" : "?";
        const resp = await fetch(`${latest.url}${sep}cb=${Date.now()}`, {
          cache: "no-store",
        });
        if (resp.ok) {
          const parsed = await resp.json();
          if (Array.isArray(parsed?.logs)) {
            rawEntries = parsed.logs;
          }
        }
      }
    } catch (err) {
      console.error("Failed reading logs from Vercel Blob:", err);
    }
  } else {
    try {
      const raw = await fs.readFile(LOCAL_LOGS_FILE, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.logs)) {
        rawEntries = parsed.logs;
      }
    } catch {}
  }

  const pruned = pruneExpiredLogs(rawEntries);
  return {
    entries: pruned,
    hadExpired: pruned.length !== rawEntries.length,
  };
}

async function writePrunedLogs(entries: AppLogEntry[]): Promise<void> {
  const pruned = pruneExpiredLogs(entries);

  if (hasBlobToken()) {
    // If all logs have expired/been cleared, delete all log blobs
    if (pruned.length === 0) {
      const existing = await list({ prefix: LOG_BLOB_PREFIX, limit: 100 });
      if (existing.blobs.length > 0) {
        await del(existing.blobs.map((b) => b.url));
      }
      return;
    }

    const ts = Date.now();
    const rand = Math.random().toString(36).slice(2, 8);
    const versionedPath = `${LOG_BLOB_PREFIX}-${ts}-${rand}.json`;
    const payload = JSON.stringify({
      retentionHours: 48,
      updatedAt: ts,
      logs: pruned,
    });

    const created = await put(versionedPath, payload, {
      access: "public",
      contentType: "application/json",
      addRandomSuffix: false,
      allowOverwrite: false,
      cacheControlMaxAge: 0,
    });

    try {
      const existing = await list({ prefix: LOG_BLOB_PREFIX, limit: 100 });
      const staleUrls = existing.blobs
        .filter((b) => b.url !== created.url)
        .map((b) => b.url);
      if (staleUrls.length > 0) {
        await del(staleUrls);
      }
    } catch {}
    return;
  }

  await fs.writeFile(
    LOCAL_LOGS_FILE,
    JSON.stringify({ retentionHours: 48, updatedAt: Date.now(), logs: pruned }),
    "utf8"
  );
}

/**
 * Reads logs and automatically deletes any entries older than 2 days (48 hours).
 */
export async function getActiveLogs(): Promise<AppLogEntry[]> {
  const { entries, hadExpired } = await readRawLogs();
  if (hadExpired) {
    // Persist the cleanup so expired logs are physically deleted from DB
    await writePrunedLogs(entries).catch(() => {});
  }
  return entries;
}

/**
 * Appends one or more log entries and prunes any entries older than 2 days (48 hours).
 */
export async function appendLogs(
  incoming: Omit<AppLogEntry, "id" | "timestamp">[]
): Promise<AppLogEntry[]> {
  const now = Date.now();
  const normalized: AppLogEntry[] = incoming.map((item, idx) => ({
    id: `log_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: now,
    level: item.level || "info",
    category: item.category || "system",
    action: String(item.action || "event").slice(0, 80),
    message: String(item.message || "").slice(0, 500),
    details: item.details,
    device: item.device ? String(item.device).slice(0, 60) : undefined,
    source: item.source || "server",
  }));

  const { entries } = await readRawLogs();
  const merged = pruneExpiredLogs([...normalized, ...entries]);
  await writePrunedLogs(merged);
  return merged;
}

/**
 * Non-throwing helper for server API routes to record an event.
 */
export async function recordServerLog(
  entry: Omit<AppLogEntry, "id" | "timestamp" | "source">
): Promise<void> {
  try {
    await appendLogs([{ ...entry, source: "server" }]);
  } catch (err) {
    console.warn("recordServerLog warning:", err);
  }
}

/**
 * Clears all logs immediately.
 */
export async function clearLogsDb(): Promise<void> {
  await writePrunedLogs([]);
}
