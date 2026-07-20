import { login } from "@/app/(auth)/actions";
import { AuthForm } from "@/components/auth-form";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string; confirm?: string }>;
}) {
  const params = await searchParams;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">Log in</CardTitle>
        <CardDescription>Welcome back. Pick up where you left off.</CardDescription>
      </CardHeader>
      <CardContent>
        {params.confirm ? (
          <Alert variant="info" role="status" className="mb-4">
            Check your inbox to confirm your email, then log in.
          </Alert>
        ) : null}

        <AuthForm action={login} mode="login" redirectTo={params.redirect} />
      </CardContent>
    </Card>
  );
}
