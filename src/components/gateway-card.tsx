"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Play, Square, Trash2, TriangleAlert } from "lucide-react";
import {
  refreshGateway,
  startGateway,
  stopGateway,
  deleteGateway,
} from "@/app/dashboard/actions";
import { StatusBadge, UsageMeter } from "@/components/gateway-status";
import { useKeepAlive } from "@/lib/use-keep-alive";
import { Card, CardContent } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

export interface GatewayCardData {
  id: string;
  name: string;
  mode: string;
  provider: string;
  url: string | null;
  status: string;
  usageFraction: number | null;
}

const MODE_LABELS: Record<string, string> = {
  ide_refresh_token: "Kiro IDE · refresh token",
  ide_json_file: "Kiro IDE · JSON file",
  cli_sqlite_db: "kiro-cli · SQLite",
  aws_sso_cache: "AWS SSO · cache",
};

/**
 * A single gateway with lifecycle controls, usage meter, session-only
 * keep-alive toggle, and a near-cap failover prompt.
 */
export function GatewayCard({ gateway }: { gateway: GatewayCardData }) {
  const [state, setState] = useState(gateway);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [keepAlive, setKeepAlive] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [canForceDelete, setCanForceDelete] = useState(false);

  const isLive = state.status === "live";
  const isStopped = state.status === "suspended";
  const nearCap = state.usageFraction !== null && state.usageFraction >= 0.85;

  useKeepAlive(state.url, keepAlive && isLive);

  // Auto-poll while the gateway is still provisioning, so the card flips to
  // Live on its own (no manual Refresh needed). Stops as soon as the status
  // settles to anything non-transient, so it doesn't poll forever.
  useEffect(() => {
    if (state.status !== "creating") return;
    let cancelled = false;
    const timer = setInterval(async () => {
      const res = await refreshGateway({ gatewayId: state.id });
      if (cancelled || !res.ok || !res.data) return;
      const d = res.data as {
        status: string;
        url: string | null;
        usageFraction: number | null;
      };
      setState((s) => ({
        ...s,
        status: d.status,
        url: d.url,
        usageFraction: d.usageFraction,
      }));
    }, 8000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [state.status, state.id]);

  async function handleDelete(force: boolean) {
    setError(null);
    setBusy("delete");
    try {
      const res = await deleteGateway({ gatewayId: state.id, force });
      if (!res.ok) {
        setError(res.error ?? "Could not delete.");
        // Provider call failed (e.g. stale token) — offer force-remove.
        if (res.data?.forceable) setCanForceDelete(true);
        return;
      }
      // Success: row removed; refresh the dashboard list.
      window.location.reload();
    } finally {
      setBusy(null);
    }
  }

  async function run(
    label: string,
    fn: () => Promise<{ ok: boolean; error?: string; data?: unknown }>,
    apply?: (data: unknown) => void,
  ) {
    setError(null);
    setBusy(label);
    try {
      const res = await fn();
      if (!res.ok) {
        setError(res.error ?? "Action failed.");
        return;
      }
      apply?.(res.data);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card data-testid="gateway-card">
      <CardContent className="pt-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <strong className="text-lg font-semibold">{state.name}</strong>
              <StatusBadge status={state.status} />
            </div>
            <p className="mt-0.5 text-xs text-[var(--color-text-subtle)]">
              {MODE_LABELS[state.mode] ?? state.mode} · {state.provider}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            data-testid="refresh-gateway"
            disabled={busy !== null}
            onClick={() =>
              run(
                "refresh",
                () => refreshGateway({ gatewayId: state.id }),
                (data) => {
                  const d = data as {
                    status: string;
                    url: string | null;
                    usageFraction: number | null;
                  };
                  setState((s) => ({
                    ...s,
                    status: d.status,
                    url: d.url,
                    usageFraction: d.usageFraction,
                  }));
                },
              )
            }
          >
            <RefreshCw className={busy === "refresh" ? "animate-spin" : ""} />
            {busy === "refresh" ? "Refreshing…" : "Refresh"}
          </Button>
        </div>

        {state.url ? (
          <p className="mt-3 text-sm">
            <code className="rounded bg-background px-2 py-1 text-[var(--color-text-muted)]">
              {state.url}
            </code>
          </p>
        ) : (
          <p className="mt-3 text-sm text-[var(--color-text-subtle)]">
            URL pending — refresh once the build finishes.
          </p>
        )}

        <div className="my-4">
          <UsageMeter fraction={state.usageFraction} />
        </div>

        {nearCap ? (
          <Alert variant="error" data-testid="failover-prompt" className="mb-4 flex-col">
            <div>
              <strong>Approaching the free-tier cap.</strong> To stay free,
              deploy a fresh gateway on another provider and switch your client
              to its URL.
            </div>
            <a
              href="/dashboard/deploy"
              className={cn(buttonVariants({ variant: "primary", size: "sm" }), "mt-2")}
            >
              Deploy failover gateway
            </a>
          </Alert>
        ) : null}

        {/* Session-only keep-alive */}
        <label
          className={
            "mb-4 flex items-center gap-2 text-sm " +
            (isLive ? "text-foreground" : "text-[var(--color-text-subtle)]")
          }
        >
          <input
            type="checkbox"
            checked={keepAlive}
            disabled={!isLive}
            onChange={(e) => setKeepAlive(e.target.checked)}
            data-testid="keepalive-toggle"
            className="size-4 accent-primary"
          />
          Keep awake while this tab is open
          <span className="text-xs text-[var(--color-text-subtle)]">
            (pings every 10 min — stops when you close the tab)
          </span>
        </label>

        {error ? (
          <Alert variant="error" data-testid="gateway-error" className="mb-3">
            {error}
          </Alert>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            data-testid="start-gateway"
            disabled={busy !== null || isLive}
            onClick={() =>
              run("start", () => startGateway({ gatewayId: state.id }), () =>
                setState((s) => ({ ...s, status: "live" })),
              )
            }
          >
            <Play />
            {busy === "start" ? "Starting…" : "Start"}
          </Button>
          <Button
            variant="secondary"
            data-testid="stop-gateway"
            disabled={busy !== null || isStopped}
            onClick={() =>
              run("stop", () => stopGateway({ gatewayId: state.id }), () =>
                setState((s) => ({ ...s, status: "suspended" })),
              )
            }
          >
            <Square />
            {busy === "stop" ? "Stopping…" : "Stop"}
          </Button>

          {confirmDelete ? (
            <>
              <Button
                variant="danger"
                data-testid="confirm-delete"
                disabled={busy !== null}
                onClick={() => handleDelete(false)}
              >
                {busy === "delete" ? "Deleting…" : "Confirm delete"}
              </Button>
              {canForceDelete ? (
                <Button
                  variant="danger"
                  data-testid="force-delete"
                  disabled={busy !== null}
                  onClick={() => handleDelete(true)}
                  title="The provider couldn't be reached (e.g. an expired token). This removes the gateway from your dashboard only — if the cloud service still exists, delete it in your provider dashboard too."
                >
                  {busy === "delete" ? "Removing…" : "Remove anyway"}
                </Button>
              ) : null}
              <Button
                variant="ghost"
                onClick={() => {
                  setConfirmDelete(false);
                  setCanForceDelete(false);
                  setError(null);
                }}
                disabled={busy !== null}
              >
                Cancel
              </Button>
            </>
          ) : (
            <Button
              variant="danger"
              data-testid="delete-gateway"
              disabled={busy !== null}
              onClick={() => setConfirmDelete(true)}
              className="ml-auto"
            >
              <Trash2 />
              Delete
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
