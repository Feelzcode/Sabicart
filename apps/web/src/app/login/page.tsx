import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { googleEnabled } from "@/env";
import { getCurrentUser, getPrimaryStore, safeNext } from "@/server/session";
import { LoginForm } from "./login-form";
import { Testimonials } from "./testimonials";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; email?: string }>;
}) {
  const { next, error, email } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect((await getPrimaryStore(user.id)) ? safeNext(next) : "/onboarding");
  return (
    <main className="grid min-h-dvh bg-surface lg:grid-cols-2">
      <div className="flex flex-col px-6 py-6 sm:px-10">
        <Logo />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <LoginForm
            next={next ?? ""}
            google={googleEnabled()}
            googleError={error === "google"}
            initialEmail={email ?? ""}
          />
        </div>
        <p className="text-center text-[13px] text-muted">
          Need help? WhatsApp us on{" "}
          <a className="font-semibold text-ink" href="https://wa.me/2348160486223">
            +234 816 048 6223
          </a>
        </p>
      </div>
      <Testimonials />
    </main>
  );
}
