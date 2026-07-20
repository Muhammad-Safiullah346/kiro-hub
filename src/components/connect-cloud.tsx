"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { connectCloudAccount } from "@/app/dashboard/deploy/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";

/**
 * Connects the user's Render account by verifying + storing (encrypted) their
 * Render API token. The token is the only persisted secret.
 */
export function ConnectCloud({
  connected,
  accountLabel,
  onConnected,
}: {
  connected: boolean;
  accountLabel?: string | null;
  onConnected?: () => void;
}) {
  const [token, setToken] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [label, setLabel] = useState<string | null>(accountLabel ?? null);
  const [isConnected, setIsConnected] = useState(connected);
  const [reconnecting, setReconnecting] = useState(false);

  async function handleConnect(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await connectCloudAccount({ provider: "render", token });
      if (!res.ok) {
        setError(res.error ?? "Could not connect that account.");
        return;
      }
      setIsConnected(true);
      setReconnecting(false);
      setLabel(res.data?.accountLabel ?? null);
      setToken("");
      onConnected?.();
    } finally {
      setPending(false);
    }
  }

  if (isConnected && !reconnecting) {
    return (
      <Card data-testid="cloud-connected">
        <CardContent className="pt-6">
          <div className="flex items-center gap-2">
            <Badge variant="success">
              <CheckCircle2 />
              Connected
            </Badge>
            <span className="text-sm">
              Render account{label ? <strong className="text-foreground"> · {label}</strong> : null}
            </span>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Your gateways will deploy into this account&rsquo;s free tier.
          </p>
          <p className="mb-3 mt-1 text-xs text-[var(--color-text-subtle)]">
            Seeing <code>Unauthorized</code> on deploy or delete? Your saved
            Render API key may have expired or been revoked — update it below.
          </p>
          <Button
            variant="ghost"
            size="sm"
            data-testid="reconnect-render"
            onClick={() => {
              setReconnecting(true);
              setError(null);
            }}
          >
            Reconnect / update token
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {reconnecting ? "Update your Render API key" : "Connect your Render account"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="mb-4 text-sm text-muted-foreground">
          Paste a Render API key. We verify it, then store it{" "}
          <strong className="text-foreground">encrypted</strong> so we can
          start/stop and update your gateway. Create one at{" "}
          <a
            href="https://dashboard.render.com/u/settings/api-keys"
            target="_blank"
            rel="noreferrer noopener"
            className="font-medium text-primary hover:underline"
          >
            Render → Account Settings → API Keys
          </a>
          .
        </p>
        <form onSubmit={handleConnect} data-testid="connect-form">
          <div className="mb-4">
            <Label htmlFor="render-token">Render API key</Label>
            <Input
              id="render-token"
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="rnd_..."
              autoComplete="off"
              required
              data-testid="render-token-input"
            />
          </div>
          {error ? (
            <Alert variant="error" data-testid="connect-error" className="mb-4">
              {error}
            </Alert>
          ) : null}
          <div className="flex gap-2">
            <Button type="submit" disabled={pending} data-testid="connect-submit">
              {pending ? "Verifying…" : reconnecting ? "Update token" : "Connect Render"}
            </Button>
            {reconnecting ? (
              <Button
                type="button"
                variant="ghost"
                disabled={pending}
                onClick={() => {
                  setReconnecting(false);
                  setToken("");
                  setError(null);
                }}
              >
                Cancel
              </Button>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
