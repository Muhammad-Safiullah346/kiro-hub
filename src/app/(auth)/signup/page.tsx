import { signup } from "@/app/(auth)/actions";
import { AuthForm } from "@/components/auth-form";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";

export default function SignupPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">Create your account</CardTitle>
        <CardDescription>
          Free forever. We never store your AWS or Kiro credentials.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <AuthForm action={signup} mode="signup" />
      </CardContent>
    </Card>
  );
}
