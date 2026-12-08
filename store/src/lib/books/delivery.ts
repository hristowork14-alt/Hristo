import "server-only";
import crypto from "node:crypto";
import { brand } from "@/config/brand";
import { getSettings } from "@/lib/data/settings";
import { getSubscription, isSubscriptionActive } from "@/lib/data/library";
import { watermarkPdf } from "@/lib/pdf/watermark";
import { createAdminClient } from "@/lib/supabase/admin";

export class DeliveryError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** Start of the member's current billing month (used for per-book fair-use limits). */
export function periodStart(sub: { current_period_end: string | null; created_at: string }) {
  if (!sub.current_period_end) return sub.created_at;
  const end = new Date(sub.current_period_end);
  const start = new Date(end);
  start.setMonth(start.getMonth() - 1);
  return new Date(Math.max(start.getTime(), new Date(sub.created_at).getTime())).toISOString();
}

/**
 * Creates a personal, watermarked copy of a book for this user and returns a short-lived private link.
 * Access: an un-revoked purchase (within its download limit) or an active membership (fair-use limit per book per month).
 */
export async function createDelivery(user: { id: string; email: string }, bookId: string) {
  const admin = createAdminClient();
  const settings = await getSettings();

  const { data: book } = await admin.from("books").select("id, slug, title, pdf_path").eq("id", bookId).maybeSingle();
  if (!book) throw new DeliveryError("Book not found.", 404);
  if (!book.pdf_path) throw new DeliveryError("This book's file isn't available yet. Please contact us.", 409);

  const { data: ent } = await admin
    .from("entitlements")
    .select("id, download_count, download_limit")
    .eq("user_id", user.id)
    .eq("book_id", book.id)
    .is("revoked_at", null)
    .maybeSingle();

  let via: "purchase" | "subscription";
  let remaining: number;
  let subscriptionId: string | null = null;

  if (ent) {
    // Atomically use one download (null = limit reached).
    const { data: count, error } = await admin.rpc("consume_entitlement_download", { p_entitlement: ent.id, p_default_limit: settings.download_limit });
    if (error) throw error;
    if (count === null) {
      throw new DeliveryError("You've used all downloads for this book. Contact us and we'll help.", 429);
    }
    via = "purchase";
    remaining = Math.max(0, (ent.download_limit ?? settings.download_limit) - (count as number));
  } else {
    const sub = await getSubscription(user.id);
    if (!sub || !isSubscriptionActive(sub)) throw new DeliveryError("This book isn't in your library.", 403);
    const since = periodStart(sub);
    const { count } = await admin
      .from("downloads")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("book_id", book.id)
      .eq("via", "subscription")
      .gte("created_at", since);
    const used = count ?? 0;
    if (used >= settings.subscription_download_limit) {
      throw new DeliveryError("You've reached this month's downloads for this book. The count resets with your next billing period.", 429);
    }
    via = "subscription";
    subscriptionId = sub.id;
    remaining = settings.subscription_download_limit - used - 1;
  }

  const undo = async () => {
    if (via === "purchase" && ent) {
      const { data: cur } = await admin.from("entitlements").select("download_count").eq("id", ent.id).single();
      if (cur && cur.download_count > 0) await admin.from("entitlements").update({ download_count: cur.download_count - 1 }).eq("id", ent.id);
    }
  };

  try {
    const { data: file, error: dlErr } = await admin.storage.from("books").download(book.pdf_path);
    if (dlErr || !file) throw new Error(`Source file missing: ${dlErr?.message}`);
    const { data: logged, error: logErr } = await admin
      .from("downloads")
      .insert({ user_id: user.id, book_id: book.id, entitlement_id: ent?.id ?? null, subscription_id: subscriptionId, via })
      .select("id")
      .single();
    if (logErr) throw logErr;
    const reference = logged.id.replace(/-/g, "").slice(0, 10).toUpperCase();

    const stamped = await watermarkPdf(new Uint8Array(await file.arrayBuffer()), { email: user.email, reference, storeName: brand.name, imprint: brand.imprint });
    const path = `${user.id}/${Date.now()}-${crypto.randomBytes(6).toString("hex")}.pdf`;
    const up = await admin.storage.from("deliveries").upload(path, stamped, { contentType: "application/pdf", upsert: false });
    if (up.error) throw up.error;
    const signed = await admin.storage.from("deliveries").createSignedUrl(path, 120, { download: `${book.slug}.pdf` });
    if (signed.error || !signed.data) throw signed.error ?? new Error("Could not sign the download link");

    // Best-effort tidy-up of this reader's older personal copies (links expire after 2 minutes anyway).
    void cleanupDeliveries(user.id, path);

    return { url: signed.data.signedUrl, remaining, via, reference };
  } catch (err) {
    await undo();
    throw err;
  }
}

async function cleanupDeliveries(userId: string, keep: string) {
  try {
    const admin = createAdminClient();
    const { data } = await admin.storage.from("deliveries").list(userId, { limit: 100 });
    const cutoff = Date.now() - 10 * 60 * 1000;
    const old = (data ?? [])
      .filter((f) => `${userId}/${f.name}` !== keep && Number(f.name.split("-")[0]) < cutoff)
      .map((f) => `${userId}/${f.name}`);
    if (old.length) await admin.storage.from("deliveries").remove(old);
  } catch (e) {
    console.warn("[delivery] cleanup skipped", e);
  }
}
