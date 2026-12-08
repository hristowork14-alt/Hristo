import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetPasswordForm } from "@/components/auth/AuthForms";
import { TLink } from "@/components/motion/PageTurn";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const sp = await searchParams;
  const token = typeof sp.token === "string" && !sp.error ? sp.token : null;
  if (!token) {
    return (
      <AuthShell title="This link has expired" intro="Password reset links work once and expire after an hour.">
        <TLink href="/forgot-password" className="btn btn-gold w-full justify-center !py-3">
          Send me a new link
        </TLink>
      </AuthShell>
    );
  }
  return (
    <AuthShell title="Choose a new password" intro="Pick something you haven’t used elsewhere — at least 8 characters.">
      <ResetPasswordForm token={token} />
    </AuthShell>
  );
}
