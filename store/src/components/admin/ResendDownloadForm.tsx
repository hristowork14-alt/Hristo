"use client";

import { useActionState } from "react";
import { Send } from "lucide-react";
import { resendDownloadEmailAction, type FormState } from "@/app/admin/actions";
import { Notice } from "@/components/admin/ui";

/** "Resend download link": emails the buyer a link to their library, optionally resetting their download count. */
export function ResendDownloadForm({ orderId, email, canReset }: { orderId: string; email: string; canReset: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(resendDownloadEmailAction.bind(null, orderId), {});
  return (
    <form action={action} className="space-y-4">
      <p className="text-sm text-muted">
        Sends <strong className="break-all text-ink">{email}</strong> the “Your books are ready” email with a link to their library. They sign in there and
        download through a private link that expires after two minutes.
      </p>
      {canReset ? (
        <label className="flex items-start gap-3 text-sm text-ink">
          <input type="checkbox" name="reset_downloads" className="mt-1 h-4 w-4 accent-[var(--gold)]" />
          <span>
            Also reset their download count for these books
            <span className="block text-xs text-faint">Use this if they ran out of downloads.</span>
          </span>
        </label>
      ) : null}
      <button className="btn btn-gold" disabled={pending}>
        <Send className="h-4 w-4" aria-hidden /> {pending ? "Sending…" : "Resend download link"}
      </button>
      {state.error ? <Notice kind="error">{state.error}</Notice> : null}
      {state.ok ? <Notice kind="ok">{state.message}</Notice> : null}
    </form>
  );
}
