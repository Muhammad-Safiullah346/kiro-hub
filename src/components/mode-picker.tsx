"use client";

import { Check } from "lucide-react";
import {
  CREDENTIAL_MODES,
  CREDENTIAL_MODE_ORDER,
  type CredentialModeId,
} from "@/lib/credential-modes";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * Card-grid picker for the four credential/proxy modes.
 * Controlled: parent owns the selected mode.
 */
export function ModePicker({
  selected,
  onSelect,
}: {
  selected: CredentialModeId | null;
  onSelect: (id: CredentialModeId) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Proxy mode"
      className="grid gap-3 sm:grid-cols-2"
    >
      {CREDENTIAL_MODE_ORDER.map((id) => {
        const mode = CREDENTIAL_MODES[id];
        const active = selected === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onSelect(id)}
            data-testid={`mode-${id}`}
            className={cn(
              "rounded-lg border bg-card p-5 text-left shadow-sm transition-colors duration-150 cursor-pointer",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              active
                ? "border-primary bg-secondary"
                : "border-border hover:border-[var(--color-border-strong)]",
            )}
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <strong className="text-base font-semibold">{mode.label}</strong>
              {active ? (
                <Badge variant="success">
                  <Check />
                  Selected
                </Badge>
              ) : null}
            </div>
            <p className="m-0 text-sm text-muted-foreground">{mode.summary}</p>
          </button>
        );
      })}
    </div>
  );
}
