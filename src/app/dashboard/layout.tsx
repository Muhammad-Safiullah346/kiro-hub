import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { createClient } from "@/lib/supabase/server";

/**
 * Layout for the protected /dashboard route group.
 * Middleware already guards these routes, but we re-check here as
 * defense-in-depth and to make the user available to children.
 */
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=/dashboard");
  }

  return (
    <>
      <SiteHeader authed />
      <main className="container mx-auto max-w-6xl px-5 py-8">{children}</main>
    </>
  );
}
