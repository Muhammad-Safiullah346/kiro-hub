"use client";

import { useActionState } from "react";
import Link from "next/link";
import { type AuthState } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";

type Action = (state: AuthState, formData: FormData) => Promise<AuthState>;

/**
 * Shared email/password form for login and signup.
 * Uses useActionState to surface server-action validation errors inline.
 */
export function AuthForm({
  action,
  mode,
  redirectTo,
}: {
  action: Action;
  mode: "login" | "signup";
  redirectTo?: string;
}) {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    action,
    null,
  );

  const isLogin = mode === "login";

  return (
    <form action={formAction} data-testid="auth-form" className="flex flex-col">
      {redirectTo ? (
        <input type="hidden" name="redirect" value={redirectTo} />
      ) : null}

      <div className="mb-4">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@example.com"
          data-testid="email-input"
        />
      </div>

      <div className="mb-4">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={isLogin ? "current-password" : "new-password"}
          required
          minLength={8}
          placeholder="At least 8 characters"
          data-testid="password-input"
        />
      </div>

      {state?.error ? (
        <Alert variant="error" data-testid="auth-error" className="mb-4">
          {state.error}
        </Alert>
      ) : null}

      <Button
        type="submit"
        disabled={pending}
        data-testid="auth-submit"
        className="w-full"
      >
        {pending
          ? isLogin
            ? "Logging in…"
            : "Creating account…"
          : isLogin
            ? "Log in"
            : "Create account"}
      </Button>

      <p className="mt-4 text-center text-sm text-muted-foreground">
        {isLogin ? (
          <>
            No account?{" "}
            <Link
              href="/signup"
              data-testid="link-signup"
              className="font-medium text-primary hover:underline"
            >
              Sign up
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link
              href="/login"
              data-testid="link-login"
              className="font-medium text-primary hover:underline"
            >
              Log in
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
