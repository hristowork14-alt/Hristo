"use client";

import { Send } from "lucide-react";
import { useActionState } from "react";
import { sendContactAction, type ContactState } from "@/app/actions/contact";

export function ContactForm() {
  const [state, action, pending] = useActionState<ContactState, FormData>(sendContactAction, {});
  if (state.ok)
    return (
      <div role="status" className="glass-strong metal-border rounded-[28px] p-8">
        <p className="font-display text-2xl font-bold text-ink">Thank you — message received.</p>
        <p className="mt-2 text-muted">We reply within two business days, from the address you gave us.</p>
      </div>
    );
  return (
    <form action={action} className="glass-strong metal-border space-y-5 rounded-[28px] p-6 md:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className="label">Your name</span>
          <input name="name" required maxLength={120} autoComplete="name" className="field mt-2" />
        </label>
        <label className="block">
          <span className="label">Email</span>
          <input name="email" type="email" required maxLength={254} autoComplete="email" className="field mt-2" />
        </label>
      </div>
      <label className="block">
        <span className="label">Subject (optional)</span>
        <input name="subject" maxLength={160} className="field mt-2" />
      </label>
      <label className="block">
        <span className="label">Message</span>
        <textarea name="message" required minLength={10} maxLength={5000} rows={6} className="field mt-2" />
      </label>
      <label className="hidden" aria-hidden>
        Company <input name="company" tabIndex={-1} autoComplete="off" />
      </label>
      {state.error ? (
        <p role="alert" className="text-sm font-semibold text-danger">
          {state.error}
        </p>
      ) : null}
      <p className="text-xs text-faint">We use your details only to answer you. See our Privacy Policy.</p>
      <button type="submit" disabled={pending} className="btn btn-gold disabled:opacity-60">
        <Send className="h-4 w-4" aria-hidden /> {pending ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
