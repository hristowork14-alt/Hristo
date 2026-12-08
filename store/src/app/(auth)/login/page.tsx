import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignInForm } from "@/components/auth/AuthForms";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { TLink } from "@/components/motion/PageTurn";
import { getUser } from "@/lib/auth";
import { safeNext } from "@/lib/utils";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null);
  if (await getUser()) redirect(next);
  return (
    <AuthShell title="Welcome back" intro="Sign in to reach your library, downloads and membership.">
      {sp.error === "google" ? (
        <p role="alert" className="mb-4 rounded-xl border border-danger/40 px-4 py-3 text-sm text-danger">
          Google sign-in isn’t available right now. Please use your email and password.
        </p>
      ) : sp.error === "link" ? (
        <p role="alert" className="mb-4 rounded-xl border border-danger/40 px-4 py-3 text-sm text-danger">
          That link is invalid or has expired. Please try again.
        </p>
      ) : sp.reset === "done" ? (
        <p role="status" className="mb-4 rounded-xl border border-gold/40 px-4 py-3 text-sm text-ink">
          Your password has been changed. Please sign in with the new one.
        </p>
      ) : null}
      <GoogleButton next={next} />
      <div className="my-6 flex items-center gap-4 text-xs font-semibold uppercase tracking-[0.16em] text-faint" aria-hidden>
        <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
      </div>
      <SignInForm next={next} />
      <p className="mt-6 text-sm text-muted">
        New here?{" "}
        <TLink href={`/signup?next=${encodeURIComponent(next)}`} className="font-semibold text-gold hover:underline">
          Create an account
        </TLink>
      </p>
    </AuthShell>
  );
}
