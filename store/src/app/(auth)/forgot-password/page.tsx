import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotPasswordForm } from "@/components/auth/AuthForms";
import { TLink } from "@/components/motion/PageTurn";

export const metadata: Metadata = { title: "Reset your password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthShell title="Reset your password" intro="Enter your account email and we’ll send you a secure link to choose a new password.">
      <ForgotPasswordForm />
      <p className="mt-6 text-sm text-muted">
        Remembered it?{" "}
        <TLink href="/login" className="font-semibold text-gold hover:underline">
          Back to sign in
        </TLink>
      </p>
    </AuthShell>
  );
}
