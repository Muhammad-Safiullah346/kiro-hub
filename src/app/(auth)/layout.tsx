import { SiteHeader } from "@/components/site-header";

/**
 * Centered card layout shared by /login and /signup.
 */
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <SiteHeader />
      <main className="flex justify-center px-5 py-16 md:py-24">
        <div className="w-full max-w-[420px]">{children}</div>
      </main>
    </>
  );
}
