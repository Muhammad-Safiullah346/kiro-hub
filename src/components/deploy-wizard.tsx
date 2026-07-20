"use client";

import { useState } from "react";
import Link from "next/link";
import { Satellite, CheckCircle2 } from "lucide-react";
import { ConnectCloud } from "@/components/connect-cloud";
import { ModePicker } from "@/components/mode-picker";
import { CredentialForm } from "@/components/credential-form";
import { ClientConfig } from "@/components/client-config";
import { deployGateway } from "@/app/dashboard/deploy/actions";
import { type CredentialInputs, type CredentialModeId } from "@/lib/credential-modes";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

type Step = "connect" | "configure" | "done";

interface DeployedInfo {
  url: string;
  proxyApiKey: string;
  serviceId: string;
}

/**
 * Orchestrates the deploy flow client-side:
 *   connect cloud -> pick mode -> enter credentials -> deploy -> show config.
 * File contents live only in component state and are sent straight to the
 * server action; nothing is persisted by us beyond the gateway record.
 */
export function DeployWizard({
  initiallyConnected,
  accountLabel,
}: {
  initiallyConnected: boolean;
  accountLabel: string | null;
}) {
  const [step, setStep] = useState<Step>(
    initiallyConnected ? "configure" : "connect",
  );
  const [mode, setMode] = useState<CredentialModeId | null>(null);
  const [name, setName] = useState("");
  const [deploying, setDeploying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deployed, setDeployed] = useState<DeployedInfo | null>(null);

  async function handleDeploy(inputs: CredentialInputs) {
    if (!mode) return;
    setError(null);

    const gwName =
      name.trim() || `kiro-gw-${Math.random().toString(36).slice(2, 8)}`;
    if (!/^[a-z0-9-]+$/.test(gwName)) {
      setError("Name must use lowercase letters, numbers, and dashes only.");
      return;
    }

    setDeploying(true);
    try {
      const res = await deployGateway({
        provider: "render",
        mode,
        name: gwName,
        inputs,
      });
      if (!res.ok || !res.data) {
        setError(res.error ?? "Deploy failed.");
        return;
      }
      setDeployed({
        url: res.data.url || "(provisioning — check your dashboard)",
        proxyApiKey: inputs.values.PROXY_API_KEY ?? "",
        serviceId: res.data.serviceId,
      });
      setStep("done");
    } finally {
      setDeploying(false);
    }
  }

  return (
    <div className="grid gap-5">
      <Steps current={step} />

      {step === "connect" ? (
        <ConnectCloud
          connected={initiallyConnected}
          accountLabel={accountLabel}
          onConnected={() => setStep("configure")}
        />
      ) : null}

      {step === "configure" ? (
        <>
          <ConnectCloud connected accountLabel={accountLabel} />

          <Card>
            <CardHeader>
              <CardTitle>1. Name your gateway</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="max-w-sm">
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="my-kiro-gw (optional)"
                  data-testid="gateway-name"
                  autoComplete="off"
                />
                <p className="mt-1 text-xs text-[var(--color-text-subtle)]">
                  Lowercase letters, numbers, dashes. We generate one if blank.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>2. Choose your proxy mode</CardTitle>
            </CardHeader>
            <CardContent>
              <ModePicker selected={mode} onSelect={setMode} />
            </CardContent>
          </Card>

          {mode ? (
            <Card>
              <CardHeader>
                <CardTitle>3. Enter your credentials</CardTitle>
              </CardHeader>
              <CardContent>
                <CredentialForm
                  modeId={mode}
                  onSubmit={handleDeploy}
                  submitting={deploying}
                />
              </CardContent>
            </Card>
          ) : null}

          {error ? (
            <Alert variant="error" data-testid="deploy-error">
              {error}
            </Alert>
          ) : null}
        </>
      ) : null}

      {step === "done" && deployed ? (
        <Card data-testid="deploy-success">
          <CardContent className="pt-6">
            <Badge variant="success" className="mb-2">
              <CheckCircle2 />
              Deployed
            </Badge>
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Satellite className="size-5 text-primary" aria-hidden />
              Your gateway is being provisioned
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Render is building your gateway (service{" "}
              <code className="rounded bg-background px-1.5 py-0.5 text-foreground">
                {deployed.serviceId}
              </code>
              ). The first request may take 30–60s while it wakes. Here&rsquo;s
              how to point your tools at it:
            </p>
            <div className="mt-5">
              <ClientConfig url={deployed.url} proxyApiKey={deployed.proxyApiKey} />
            </div>
            <div className="mt-6 flex gap-3">
              <Link
                href="/dashboard"
                className={cn(buttonVariants({ variant: "primary" }))}
              >
                Go to dashboard
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function Steps({ current }: { current: Step }) {
  const steps: { id: Step; label: string }[] = [
    { id: "connect", label: "Connect cloud" },
    { id: "configure", label: "Configure & deploy" },
    { id: "done", label: "Get config" },
  ];
  const order: Step[] = ["connect", "configure", "done"];
  const idx = order.indexOf(current);
  return (
    <div className="flex flex-wrap gap-2">
      {steps.map((s, i) => (
        <Badge key={s.id} variant={i <= idx ? "success" : "muted"}>
          {i + 1}. {s.label}
        </Badge>
      ))}
    </div>
  );
}
