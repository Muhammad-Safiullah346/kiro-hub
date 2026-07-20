import Link from "next/link";
import { Satellite } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Top navigation. `authed` toggles between marketing links and app links.
 * Server component — no client state needed here.
 */
export function SiteHeader({ authed = false }: { authed?: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/80 backdrop-blur supports-[backdrop-filter]:bg-card/60">
      <div className="container mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link
          href={authed ? "/dashboard" : "/"}
          className="inline-flex items-center gap-2 text-lg font-bold text-foreground"
        >
          <Satellite className="size-5 text-primary" aria-hidden />
          Kiro Hub
        </Link>
        <nav className="flex items-center gap-3">
          {authed ? (
            <>
              <Link
                href="/dashboard"
                className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
              >
                Dashboard
              </Link>
              <form action="/auth/signout" method="post">
                <Button variant="secondary" size="sm" type="submit">
                  Sign out
                </Button>
              </form>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className={cn(buttonVariants({ variant: "primary", size: "sm" }))}
              >
                Get started
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
