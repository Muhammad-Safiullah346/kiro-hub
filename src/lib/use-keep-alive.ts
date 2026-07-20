"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Session-only keep-alive. While `enabled` and the tab is open, the browser
 * pings the gateway URL directly every `intervalMs` to prevent the free-tier
 * 15-min idle sleep DURING an active coding session. It stops when disabled or
 * the component unmounts, so idle hours stay low (free-forever preserved).
 *
 * Zero server cost: the ping goes browser -> gateway, never through our infra.
 * Uses no-cors so cross-origin pings don't error on opaque responses.
 */
export function useKeepAlive(url: string | null, enabled: boolean, intervalMs = 600_000) {
  const [lastPing, setLastPing] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!enabled || !url) {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
      return;
    }

    const ping = async () => {
      try {
        await fetch(`${url.replace(/\/$/, "")}/health`, {
          method: "GET",
          mode: "no-cors",
          cache: "no-store",
        });
        setLastPing(Date.now());
      } catch {
        // opaque/no-cors responses or transient errors are fine — best-effort
        setLastPing(Date.now());
      }
    };

    ping();
    timer.current = setInterval(ping, intervalMs);
    return () => {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
    };
  }, [url, enabled, intervalMs]);

  return { lastPing };
}
