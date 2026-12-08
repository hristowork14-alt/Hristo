"use client";

import { Star } from "lucide-react";
import { useActionState, useState } from "react";
import { submitReview, type ReviewState } from "@/app/actions/reviews";
import { cn } from "@/lib/utils";

const LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

export function ReviewForm({ bookId, slug, existing }: { bookId: string; slug: string; existing?: { rating: number; title: string | null; body: string } | null }) {
  const [state, action, pending] = useActionState<ReviewState, FormData>(submitReview, { ok: false });
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [hover, setHover] = useState(0);
  const shown = hover || rating;

  return (
    <form action={action} className="glass rounded-[28px] p-6 md:p-8" aria-labelledby="review-form-title">
      <h3 id="review-form-title" className="font-display text-xl font-bold text-ink">
        {existing ? "Edit your review" : "Write a review"}
      </h3>
      <p className="mt-1 text-sm text-muted">You can review this book because it’s in your library. Reviews publish immediately.</p>
      <input type="hidden" name="bookId" value={bookId} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="rating" value={rating || ""} />

      <fieldset className="mt-6">
        <legend className="label">Your rating</legend>
        <div className="mt-2 flex items-center gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((i) => (
            <button
              key={i}
              type="button"
              aria-label={`${i} star${i > 1 ? "s" : ""} — ${LABELS[i]}`}
              aria-pressed={rating === i}
              onClick={() => setRating(i)}
              onMouseEnter={() => setHover(i)}
              className="rounded-md p-1 transition hover:scale-110"
            >
              <Star className={cn("h-7 w-7", i <= shown ? "fill-gold text-gold" : "text-line-strong")} aria-hidden />
            </button>
          ))}
          <span className="ml-3 text-sm font-semibold text-muted" aria-live="polite">
            {LABELS[shown]}
          </span>
        </div>
      </fieldset>

      <label className="mt-5 block">
        <span className="label">Headline (optional)</span>
        <input name="title" maxLength={120} defaultValue={existing?.title ?? ""} className="field mt-2" placeholder="Sum it up in a few words" />
      </label>
      <label className="mt-5 block">
        <span className="label">Your review</span>
        <textarea name="body" required minLength={10} maxLength={4000} rows={5} defaultValue={existing?.body ?? ""} className="field mt-2 resize-y" placeholder="What worked for you? Who would you recommend it to?" />
      </label>

      {state.error ? (
        <p role="alert" className="mt-4 text-sm font-semibold text-danger">
          {state.error}
        </p>
      ) : null}
      {state.ok && state.message ? (
        <p role="status" className="mt-4 text-sm font-semibold text-gold">
          {state.message}
        </p>
      ) : null}

      <button type="submit" disabled={pending || !rating} className="btn btn-gold mt-6 disabled:cursor-not-allowed disabled:opacity-50">
        {pending ? "Publishing…" : existing ? "Update review" : "Publish review"}
      </button>
    </form>
  );
}
