import type { AppLogEntry, LogCategory, LogLevel } from "./server-logs";

export type { AppLogEntry, LogCategory, LogLevel };

function detectDeviceLabel(): string {
  if (typeof navigator === "undefined") return "Server";
  const ua = navigator.userAgent || "";
  if (/iPhone/i.test(ua)) return "Mobile (iPhone)";
  if (/iPad/i.test(ua)) return "Tablet (iPad)";
  if (/Android/i.test(ua)) return "Mobile (Android)";
  if (/Mac/i.test(ua)) return "Desktop (Mac)";
  if (/Windows/i.test(ua)) return "Desktop (Windows)";
  return "Desktop";
}

/**
 * Non-blocking client event logger. Sends logs to /api/logs where they are
 * persisted in the cloud DB for 2 days (48 hours) and auto-deleted afterward.
 */
export function logEvent(params: {
  level?: LogLevel;
  category: LogCategory;
  action: string;
  message: string;
  details?: Record<string, any>;
}): void {
  if (typeof window === "undefined") return;
  try {
    const payload = JSON.stringify({
      level: params.level || "info",
      category: params.category,
      action: params.action,
      message: params.message,
      details: params.details,
      device: detectDeviceLabel(),
    });

    fetch("/api/logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {}
}

export async function fetchCloudLogs(): Promise<AppLogEntry[]> {
  if (typeof window === "undefined") return [];
  try {
    const resp = await fetch(`/api/logs?t=${Date.now()}`, {
      cache: "no-store",
    });
    if (!resp.ok) return [];
    const data = await resp.json();
    return Array.isArray(data?.logs) ? data.logs : [];
  } catch {
    return [];
  }
}

export async function clearCloudLogs(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    const resp = await fetch("/api/logs", { method: "DELETE" });
    return resp.ok;
  } catch {
    return false;
  }
}
