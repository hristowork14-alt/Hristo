"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { getUser, getProfile } from "@/lib/auth";
import { CATALOG_TAG } from "@/lib/data/catalog";
import { createAdminClient } from "@/lib/supabase/admin";

export type ReviewState = { ok: boolean; error?: string; message?: string };

const ReviewSchema = z.object({
  bookId: z.uuid(),
  slug: z.string().min(1).max(120),
  rating: z.coerce.number().int().min(1, "Choose a star rating.").max(5),
  title: z.string().trim().max(120, "Keep the headline under 120 characters.").optional(),
  body: z.string().trim().min(10, "Please write at least a sentence (10+ characters).").max(4000, "Please keep it under 4,000 characters."),
});

/** Publishes a review instantly. The database only accepts it from verified buyers or active members (checked inside the database by can_review). */
export async function submitReview(_prev: ReviewState, formData: FormData): Promise<ReviewState> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Please sign in to write a review." };
  const parsed = ReviewSchema.safeParse({
    bookId: formData.get("bookId"),
    slug: formData.get("slug"),
    rating: formData.get("rating"),
    title: formData.get("title") || undefined,
    body: formData.get("body"),
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check your review." };
  const { bookId, slug, rating, title, body } = parsed.data;

  await getProfile(); // the review shows the reader's display name from their profile
  const db = createAdminClient();
  const { error } = await db
    .from("reviews")
    .upsert({ book_id: bookId, user_id: user.id, rating, title: title || null, body }, { onConflict: "book_id,user_id" });
  if (error) {
    if (error.code === "42501" || /row-level security/i.test(error.message)) {
      return { ok: false, error: "Only readers who bought this book or have an active membership can review it." };
    }
    return { ok: false, error: "We couldn't save your review. Please try again." };
  }
  updateTag(CATALOG_TAG);
  revalidatePath(`/books/${slug}`);
  return { ok: true, message: "Thank you — your review is live." };
}

/** Authors can remove their own review; admins can remove any review. */
export async function deleteReview(reviewId: string, slug?: string) {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  const profile = await getProfile();
  const id = z.uuid().parse(reviewId);
  if (profile?.role === "admin") {
    const admin = createAdminClient();
    await admin.from("reviews").delete().eq("id", id);
  } else {
    const db = createAdminClient();
    await db.from("reviews").delete().eq("id", id).eq("user_id", user.id);
  }
  updateTag(CATALOG_TAG);
  if (slug) revalidatePath(`/books/${slug}`);
  revalidatePath("/admin/reviews");
}
