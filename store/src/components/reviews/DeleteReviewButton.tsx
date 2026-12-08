"use client";

import { Trash2 } from "lucide-react";
import { useTransition } from "react";
import { deleteReview } from "@/app/actions/reviews";

export function DeleteReviewButton({ id, slug, label = "Delete" }: { id: string; slug?: string; label?: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (confirm("Delete this review? This can’t be undone.")) start(() => deleteReview(id, slug));
      }}
      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-muted transition hover:text-danger disabled:opacity-50"
    >
      <Trash2 className="h-3.5 w-3.5" aria-hidden /> {pending ? "Deleting…" : label}
    </button>
  );
}
