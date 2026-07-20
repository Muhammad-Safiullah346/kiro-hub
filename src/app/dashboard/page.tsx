import Link from "next/link";
import { Plus, Rocket } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { listGateways } from "@/lib/data/gateways";
import { GatewayCard } from "@/components/gateway-card";
import { Card, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const gateways = await listGateways();

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Your gateways</h1>
          <p className="mt-1 text-sm text-muted-foreground" data-testid="dashboard-greeting">
            Signed in as <strong className="text-foreground">{user?.email}</strong>
          </p>
        </div>
        {gateways.length > 0 ? (
          <Link
            href="/dashboard/deploy"
            data-testid="deploy-cta"
            className={cn(buttonVariants({ variant: "primary" }))}
          >
            <Plus />
            Deploy another
          </Link>
        ) : null}
      </div>

      {gateways.length === 0 ? (
        <Card className="mt-6" data-testid="gateways-empty">
          <CardContent className="flex flex-col items-start gap-3 pt-6">
            <span className="flex size-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Rocket className="size-6" aria-hidden />
            </span>
            <h2 className="text-lg font-semibold">No gateways yet</h2>
            <p className="max-w-prose text-sm text-muted-foreground">
              You haven&rsquo;t deployed a kiro-gateway yet. Spin one up in your
              own free Render account — no cloning, no <code>.env</code> editing.
            </p>
            <Link
              href="/dashboard/deploy"
              data-testid="deploy-cta"
              className={cn(buttonVariants({ variant: "primary" }))}
            >
              <Rocket />
              Deploy a gateway
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="mt-6 grid gap-4" data-testid="gateways-list">
          {gateways.map((gw) => (
            <GatewayCard
              key={gw.id}
              gateway={{
                id: gw.id,
                name: gw.name,
                mode: gw.mode,
                provider: gw.provider,
                url: gw.url,
                status: gw.status,
                usageFraction: gw.usage_fraction,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
