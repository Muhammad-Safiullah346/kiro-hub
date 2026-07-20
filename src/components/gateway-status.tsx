"use client";

import { type GatewayStatus } from "@/lib/providers/types";
import { Badge } from "@/components/ui/badge";

const STATUS_META: Record<
  string,
  { label: string; variant: "success" | "warning" | "danger" | "muted" }
> = {
  creating: { label: "Provisioning", variant: "warning" },
  live: { label: "Live", variant: "success" },
  sleeping: { label: "Sleeping", variant: "muted" },
  suspended: { label: "Stopped", variant: "muted" },
  failed: { label: "Failed", variant: "danger" },
  unknown: { label: "Unknown", variant: "muted" },
};

export function StatusBadge({ status }: { status: GatewayStatus | string }) {
  const meta = STATUS_META[status] ?? STATUS_META.unknown;
  return (
    <Badge variant={meta.variant} data-testid="status-badge">
      <span
        className={
          "size-1.5 rounded-full " +
          (meta.variant === "success"
            ? "bg-success"
            : meta.variant === "warning"
              ? "bg-warning"
              : meta.variant === "danger"
                ? "bg-destructive"
                : "bg-muted-foreground")
        }
        aria-hidden
      />
      {meta.label}
    </Badge>
  );
}

/**
 * Free-tier usage meter. fraction is 0..1, or null when unknown.
 * Turns amber near the cap (>=0.85) to cue failover.
 */
export function UsageMeter({ fraction }: { fraction: number | null }) {
  if (fraction === null || Number.isNaN(fraction)) {
    return (
      <p className="m-0 text-xs text-[var(--color-text-subtle)]">
        Free-tier usage: unknown
      </p>
    );
  }
  const pct = Math.min(100, Math.round(fraction * 100));
  const near = fraction >= 0.85;
  return (
    <div data-testid="usage-meter">
      <div className="mb-1 flex justify-between text-xs text-muted-foreground">
        <span>Free-tier usage</span>
        <span className={near ? "text-warning" : undefined}>{pct}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
        <div
          className={
            "h-full rounded-full transition-all duration-300 " +
            (near ? "bg-warning" : "bg-primary")
          }
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
