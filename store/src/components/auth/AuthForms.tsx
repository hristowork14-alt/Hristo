"use client";

import { useActionState } from "react";
import { forgotPasswordAction, resetPasswordAction, signInAction, signUpAction, type AuthState } from "@/app/actions/auth";
import { TLink } from "@/components/motion/PageTurn";

function Feedback({ state }: { state: AuthState }) {
  if (state.error)
    return (
      <p role="alert" className="rounded-xl border border-danger/40 px-4 py-3 text-sm font-semibold text-danger">
        {state.error}
      </p>
    );
  if (state.message)
    return (
      <p role="status" className="rounded-xl border border-gold/50 px-4 py-3 text-sm text-ink">
        {state.message}
      </p>
    );
  return null;
}

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signInAction, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />
      <label className="block">
        <span className="label">Email</span>
        <input name="email" type="email" autoComplete="email" required defaultValue={state.email} className="field mt-2" />
      </label>
      <label className="block">
        <span className="flex items-center justify-between">
          <span className="label">Password</span>
          <TLink href="/forgot-password" className="text-xs font-semibold text-gold hover:underline">
            Forgot password?
          </TLink>
        </span>
        <input name="password" type="password" autoComplete="current-password" required className="field mt-2" />
      </label>
      <Feedback state={state} />
      <button type="submit" disabled={pending} className="btn btn-gold w-full justify-center !py-3 disabled:opacity-60">
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

export function SignUpForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signUpAction, {});
  if (state.message) return <Feedback state={state} />;
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />
      <label className="block">
        <span className="label">First name (optional)</span>
        <input name="name" autoComplete="given-name" maxLength={60} className="field mt-2" />
      </label>
      <label className="block">
        <span className="label">Email</span>
        <input name="email" type="email" autoComplete="email" required defaultValue={state.email} className="field mt-2" />
      </label>
      <label className="block">
        <span className="label">Password</span>
        <input name="password" type="password" autoComplete="new-password" required minLength={8} className="field mt-2" aria-describedby="pw-help" />
        <span id="pw-help" className="mt-1.5 block text-xs text-faint">
          At least 8 characters.
        </span>
      </label>
      <label className="flex items-start gap-3 text-sm text-muted">
        <input type="checkbox" name="terms" required className="mt-1 h-4 w-4 accent-[var(--gold)]" />
        <span>
          I agree to the{" "}
          <TLink href="/legal/terms" className="font-semibold text-gold hover:underline">
            Terms
          </TLink>{" "}
          and have read the{" "}
          <TLink href="/legal/privacy" className="font-semibold text-gold hover:underline">
            Privacy Policy
          </TLink>
          .
        </span>
      </label>
      <Feedback state={state} />
      <button type="submit" disabled={pending} className="btn btn-gold w-full justify-center !py-3 disabled:opacity-60">
        {pending ? "Creating your account…" : "Create account"}
      </button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(forgotPasswordAction, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <label className="block">
        <span className="label">Email</span>
        <input name="email" type="email" autoComplete="email" required defaultValue={state.email} className="field mt-2" />
      </label>
      <Feedback state={state} />
      <button type="submit" disabled={pending} className="btn btn-gold w-full justify-center !py-3 disabled:opacity-60">
        {pending ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="token" value={token} />
      <label className="block">
        <span className="label">New password</span>
        <input name="password" type="password" autoComplete="new-password" required minLength={8} className="field mt-2" />
      </label>
      <label className="block">
        <span className="label">Repeat new password</span>
        <input name="confirm" type="password" autoComplete="new-password" required minLength={8} className="field mt-2" />
      </label>
      <Feedback state={state} />
      <button type="submit" disabled={pending} className="btn btn-gold w-full justify-center !py-3 disabled:opacity-60">
        {pending ? "Saving…" : "Save new password"}
      </button>
    </form>
  );
}
