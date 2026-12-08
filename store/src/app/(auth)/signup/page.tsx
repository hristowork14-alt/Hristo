import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignUpForm } from "@/components/auth/AuthForms";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { TLink } from "@/components/motion/PageTurn";
import { getUser } from "@/lib/auth";
import { safeNext } from "@/lib/utils";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null);
  if (await getUser()) redirect(next);
  return (
    <AuthShell title="Create your account" intro="Your account is your library. Everything you buy stays here for good.">
      <GoogleButton next={next} label="Sign up with Google" />
      <div className="my-6 flex items-center gap-4 text-xs font-semibold uppercase tracking-[0.16em] text-faint" aria-hidden>
        <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
      </div>
      <SignUpForm next={next} />
      <p className="mt-6 text-sm text-muted">
        Already have an account?{" "}
        <TLink href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-gold hover:underline">
          Sign in
        </TLink>
      </p>
    </AuthShell>
  );
}
