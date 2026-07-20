import Link from "next/link";
import {
  LogIn,
  KeyRound,
  Cloud,
  ClipboardCheck,
  ArrowRight,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    n: "1",
    icon: LogIn,
    t: "Sign in",
    d: "Create a free account. We never store your AWS or Kiro credentials.",
  },
  {
    n: "2",
    icon: KeyRound,
    t: "Pick your proxy mode",
    d: "Kiro IDE token or JSON, kiro-cli SQLite, or AWS SSO cache — all four supported.",
  },
  {
    n: "3",
    icon: Cloud,
    t: "Connect your cloud",
    d: "Link your own free Render account. The gateway runs there, on your dime ($0).",
  },
  {
    n: "4",
    icon: ClipboardCheck,
    t: "Copy & code",
    d: "We hand you a ready-to-paste config for Claude Code, Cursor, or the OpenAI SDK.",
  },
];

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main>
        {/* Hero */}
        <section className="container mx-auto max-w-6xl px-5 py-20 md:py-28">
          <div className="max-w-2xl">
            <Badge variant="muted" className="mb-5">
              Zero cost · Your cloud · Your credentials
            </Badge>
            <h1 className="text-4xl font-bold leading-[1.1] tracking-tight md:text-5xl">
              Run your own kiro-gateway without the{" "}
              <span className="text-primary">setup headache.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
              No cloning the repo. No editing <code>.env</code> by hand. No
              hosting bills. Pick how you want to proxy your Claude Code requests
              — Kiro IDE, kiro-cli, refresh token, or AWS SSO — and Kiro Hub
              deploys a gateway into <strong className="text-foreground">your own</strong>{" "}
              free-tier cloud in one click.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/signup"
                className={cn(buttonVariants({ variant: "primary", size: "lg" }))}
              >
                Deploy your gateway
                <ArrowRight />
              </Link>
              <Link
                href="/login"
                className={cn(buttonVariants({ variant: "ghost", size: "lg" }))}
              >
                I already have an account
              </Link>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="container mx-auto max-w-6xl px-5 pb-24">
          <h2 className="text-2xl font-semibold tracking-tight">How it works</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <Card
                  key={step.n}
                  className="transition-colors duration-150 hover:border-[var(--color-border-strong)]"
                >
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <span className="flex size-10 items-center justify-center rounded-md bg-primary/10 text-primary">
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <Badge variant="success">Step {step.n}</Badge>
                    </div>
                    <CardTitle className="mt-3">{step.t}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {step.d}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-6">
        <div className="container mx-auto max-w-6xl px-5 text-sm text-[var(--color-text-subtle)]">
          Kiro Hub is an independent project, not affiliated with AWS, Anthropic,
          or Kiro. Use in compliance with the underlying APIs&rsquo; terms of
          service.
        </div>
      </footer>
    </>
  );
}
