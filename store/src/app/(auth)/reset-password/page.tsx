import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetPasswordForm } from "@/components/auth/AuthForms";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default async function ResetPasswordPage() {
  await requireUser("/reset-password");
  return (
    <AuthShell title="Choose a new password" intro="Pick something you haven’t used elsewhere — at least 8 characters.">
      <ResetPasswordForm />
    </AuthShell>
  );
}
