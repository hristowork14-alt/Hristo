"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { brand } from "@/config/brand";
import { assertAdmin } from "@/lib/auth";
import { generateSample } from "@/lib/books/samples";
import { getSettings, getStoreSettings, hasContactEmail } from "@/lib/data/settings";
import { sendEmail } from "@/lib/email";
import { booksReadyEmail } from "@/lib/email/templates";
import { env } from "@/lib/env";
import { CATALOG_TAG } from "@/lib/data/catalog";
import { countPdfPages } from "@/lib/pdf/sample";
import { createAdminClient } from "@/lib/supabase/admin";
import { EMAIL_RE, slugify } from "@/lib/utils";

export type FormState = { ok?: boolean; error?: string; message?: string };

const cents = (label: string) =>
  z
    .string()
    .trim()
    .regex(/^\d{1,5}(\.\d{1,2})?$/, `${label}: use a price like 12.99`)
    .transform((v) => Math.round(parseFloat(v) * 100));

const bool = (v: FormDataEntryValue | null) => v === "on" || v === "true";

function refreshCatalog(...paths: string[]) {
  updateTag(CATALOG_TAG);
  for (const p of ["/", "/books", "/bundles", "/pricing", ...paths]) revalidatePath(p);
}

/* ── Uploads ─────────────────────────────────────────────────────────── */

/** Signed upload URL so large files go straight from the browser to private storage. */
export async function createUploadUrl(kind: "cover" | "pdf", filename: string) {
  await assertAdmin();
  const admin = createAdminClient();
  const ext = kind === "pdf" ? "pdf" : (filename.split(".").pop() ?? "webp").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "webp";
  const bucket = kind === "pdf" ? "books" : "covers";
  const path = `uploads/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${ext}`;
  const { data, error } = await admin.storage.from(bucket).createSignedUploadUrl(path);
  if (error || !data) throw new Error(error?.message ?? "Could not create upload URL");
  return { bucket, path: data.path, signedUrl: data.signedUrl };
}

/* ── Books ───────────────────────────────────────────────────────────── */

const BookSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(1, "Title is required.").max(160),
  slug: z.string().trim().max(80).optional(),
  subtitle: z.string().trim().max(240).optional(),
  author: z.string().trim().max(80, "Author can be at most 80 characters.").optional(),
  description: z.string().trim().max(20000).default(""),
  genre_slug: z.string().min(1, "Choose a genre."),
  tags: z.string().max(500).default(""),
  price_usd: cents("USD price"),
  price_eur: cents("EUR price"),
  sample_pages: z.coerce.number().int().min(1).max(100),
  new_badge: z.enum(["auto", "on", "off"]),
  accent_color: z.union([z.literal(""), z.string().regex(/^#[0-9a-fA-F]{6}$/, "Accent colour must look like #1b2a5a")]).optional(),
  cover_path: z.string().max(300).optional(),
  pdf_path: z.string().max(300).optional(),
});

export async function saveBookAction(_prev: FormState, form: FormData): Promise<FormState> {
  await assertAdmin();
  const raw = Object.fromEntries(["id", "title", "slug", "subtitle", "author", "description", "genre_slug", "tags", "price_usd", "price_eur", "sample_pages", "new_badge", "accent_color", "cover_path", "pdf_path"].map((k) => [k, form.get(k) ?? undefined]));
  if (!raw.id) delete raw.id;
  const parsed = BookSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;
  const admin = createAdminClient();
  const slug = slugify(v.slug || v.title);
  if (!slug) return { error: "Please choose a title or URL slug with letters or numbers." };

  const { data: before } = v.id ? await admin.from("books").select("pdf_path, sample_pages, sample_path, slug").eq("id", v.id).maybeSingle() : { data: null };
  const is_published = bool(form.get("is_published"));
  if (is_published && !v.pdf_path) return { error: "Upload the book PDF before publishing." };

  const row = {
    title: v.title,
    slug,
    subtitle: v.subtitle || null,
    author: v.author && v.author.length >= 2 ? v.author : brand.imprint,
    description: v.description,
    genre_slug: v.genre_slug,
    tags: v.tags.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 12),
    price_usd_cents: v.price_usd,
    price_eur_cents: v.price_eur,
    sample_pages: v.sample_pages,
    new_badge: v.new_badge,
    is_bestseller: bool(form.get("is_bestseller")),
    is_featured: bool(form.get("is_featured")),
    is_published,
    accent_color: v.accent_color || null,
    cover_path: v.cover_path || null,
    pdf_path: v.pdf_path || null,
  };

  const res = v.id ? await admin.from("books").update(row).eq("id", v.id).select("id, slug, title, pdf_path, sample_pages").single() : await admin.from("books").insert(row).select("id, slug, title, pdf_path, sample_pages").single();
  if (res.error) {
    if (res.error.code === "23505") return { error: "Another book already uses that URL slug. Please change it." };
    return { error: `Could not save: ${res.error.message}` };
  }
  const book = res.data;

  // New PDF or new sample length → rebuild the free sample and page count.
  let note = "";
  if (book.pdf_path && (!before || before.pdf_path !== book.pdf_path || before.sample_pages !== book.sample_pages || !before.sample_path)) {
    try {
      const s = await generateSample({ ...book, pdf_path: book.pdf_path });
      note = ` Sample rebuilt (${s.samplePages} of ${s.pageCount} pages).`;
    } catch (e) {
      note = ` Warning: the sample could not be built (${e instanceof Error ? e.message : "unknown error"}). Is the PDF valid?`;
    }
  }
  refreshCatalog(`/books/${book.slug}`, ...(before?.slug && before.slug !== book.slug ? [`/books/${before.slug}`] : []));
  if (!v.id) redirect(`/admin/books/${book.id}?created=1`);
  return { ok: true, message: `Saved.${note}` };
}

export async function regenerateSampleAction(bookId: string): Promise<FormState> {
  await assertAdmin();
  const admin = createAdminClient();
  const { data: book } = await admin.from("books").select("id, slug, title, pdf_path, sample_pages").eq("id", bookId).single();
  if (!book?.pdf_path) return { error: "Upload a PDF first." };
  try {
    const s = await generateSample({ ...book, pdf_path: book.pdf_path });
    refreshCatalog(`/books/${book.slug}`);
    return { ok: true, message: `Sample rebuilt: first ${s.samplePages} of ${s.pageCount} pages.` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Sample failed" };
  }
}

export async function inspectPdfAction(path: string) {
  await assertAdmin();
  const admin = createAdminClient();
  const { data } = await admin.storage.from("books").download(path);
  if (!data) return { pages: null };
  try {
    return { pages: await countPdfPages(new Uint8Array(await data.arrayBuffer())) };
  } catch {
    return { pages: null, error: "This file doesn't look like a valid PDF." };
  }
}

export async function deleteBookAction(bookId: string): Promise<FormState> {
  await assertAdmin();
  const admin = createAdminClient();
  const { count } = await admin.from("entitlements").select("id", { count: "exact", head: true }).eq("book_id", bookId);
  if ((count ?? 0) > 0) return { error: `${count} reader(s) own this book, so it can't be deleted — purchases never disappear. Unpublish it instead.` };
  const { data: book } = await admin.from("books").select("slug, cover_path, pdf_path, sample_path").eq("id", bookId).single();
  const { error } = await admin.from("books").delete().eq("id", bookId);
  if (error) return { error: error.message };
  if (book?.cover_path) await admin.storage.from("covers").remove([book.cover_path]);
  if (book?.pdf_path) await admin.storage.from("books").remove([book.pdf_path]);
  if (book?.sample_path) await admin.storage.from("samples").remove([book.sample_path]);
  refreshCatalog();
  redirect("/admin/books?deleted=1");
}

/* ── Bundles ─────────────────────────────────────────────────────────── */

export async function saveBundleAction(_prev: FormState, form: FormData): Promise<FormState> {
  await assertAdmin();
  const parsed = z
    .object({
      id: z.uuid().optional(),
      title: z.string().trim().min(1, "Title is required.").max(160),
      slug: z.string().trim().max(80).optional(),
      subtitle: z.string().trim().max(240).optional(),
      description: z.string().trim().max(5000).default(""),
      price_usd: cents("USD price"),
      price_eur: cents("EUR price"),
    })
    .safeParse({
      id: form.get("id") || undefined,
      title: form.get("title"),
      slug: form.get("slug") || undefined,
      subtitle: form.get("subtitle") || undefined,
      description: form.get("description") ?? "",
      price_usd: form.get("price_usd"),
      price_eur: form.get("price_eur"),
    });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;
  const bookIds = form.getAll("book_ids").map(String).filter((id) => /^[0-9a-f-]{36}$/.test(id));
  if (bookIds.length < 2) return { error: "A bundle needs at least two books." };
  const admin = createAdminClient();
  const row = {
    title: v.title,
    slug: slugify(v.slug || v.title),
    subtitle: v.subtitle || null,
    description: v.description,
    price_usd_cents: v.price_usd,
    price_eur_cents: v.price_eur,
    is_published: bool(form.get("is_published")),
  };
  const res = v.id ? await admin.from("bundles").update(row).eq("id", v.id).select("id, slug").single() : await admin.from("bundles").insert(row).select("id, slug").single();
  if (res.error) return { error: res.error.code === "23505" ? "That URL slug is taken." : res.error.message };
  await admin.from("bundle_items").delete().eq("bundle_id", res.data.id);
  const { error } = await admin.from("bundle_items").insert(bookIds.map((book_id, position) => ({ bundle_id: res.data.id, book_id, position })));
  if (error) return { error: error.message };
  refreshCatalog(`/bundles/${res.data.slug}`);
  if (!v.id) redirect(`/admin/bundles/${res.data.id}?created=1`);
  return { ok: true, message: "Saved." };
}

export async function deleteBundleAction(id: string) {
  await assertAdmin();
  const admin = createAdminClient();
  await admin.from("bundles").delete().eq("id", id);
  refreshCatalog();
  redirect("/admin/bundles?deleted=1");
}

/* ── Discount codes ──────────────────────────────────────────────────── */

export async function saveDiscountAction(_prev: FormState, form: FormData): Promise<FormState> {
  await assertAdmin();
  const kind = form.get("kind") === "amount" ? "amount" : "percent";
  const code = String(form.get("code") ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) return { error: "Codes use 3–32 letters, numbers, dashes or underscores." };
  const opt = (k: string) => (String(form.get(k) ?? "").trim() || null);
  const row: Record<string, unknown> = {
    code,
    description: opt("description"),
    applies_to: ["all", "books", "bundles"].includes(String(form.get("applies_to"))) ? String(form.get("applies_to")) : "all",
    max_redemptions: opt("max_redemptions") ? Number(opt("max_redemptions")) : null,
    starts_at: opt("starts_at") ? new Date(String(opt("starts_at"))).toISOString() : null,
    expires_at: opt("expires_at") ? new Date(String(opt("expires_at"))).toISOString() : null,
    is_active: true,
    percent_off: null,
    amount_off_usd_cents: null,
    amount_off_eur_cents: null,
  };
  if (kind === "percent") {
    const p = Number(form.get("percent_off"));
    if (!Number.isInteger(p) || p < 1 || p > 100) return { error: "Percent off must be a whole number from 1 to 100." };
    row.percent_off = p;
  } else {
    const usd = cents("USD amount").safeParse(String(form.get("amount_usd") ?? ""));
    const eur = cents("EUR amount").safeParse(String(form.get("amount_eur") ?? ""));
    if (!usd.success || !eur.success || usd.data <= 0 || eur.data <= 0) return { error: "Enter both a USD and a EUR amount, like 5.00." };
    row.amount_off_usd_cents = usd.data;
    row.amount_off_eur_cents = eur.data;
  }
  if (row.max_redemptions !== null && (!Number.isInteger(row.max_redemptions) || (row.max_redemptions as number) < 1)) return { error: "Max uses must be a whole number." };
  const admin = createAdminClient();
  const { error } = await admin.from("discount_codes").insert(row as never);
  if (error) return { error: error.code === "23505" ? "That code already exists." : error.message };
  revalidatePath("/admin/discounts");
  return { ok: true, message: `Code ${code} created.` };
}

export async function toggleDiscountAction(id: string, active: boolean) {
  await assertAdmin();
  await createAdminClient().from("discount_codes").update({ is_active: active }).eq("id", id);
  revalidatePath("/admin/discounts");
}

export async function deleteDiscountAction(id: string) {
  await assertAdmin();
  const admin = createAdminClient();
  const { data } = await admin.from("discount_codes").select("redemption_count").eq("id", id).single();
  if (data && data.redemption_count > 0) await admin.from("discount_codes").update({ is_active: false }).eq("id", id);
  else await admin.from("discount_codes").delete().eq("id", id);
  revalidatePath("/admin/discounts");
}

/* ── Customers & access ──────────────────────────────────────────────── */

export async function grantBookAction(userId: string, form: FormData) {
  await assertAdmin();
  const bookId = String(form.get("book_id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(bookId)) return;
  const admin = createAdminClient();
  const { data: existing } = await admin.from("entitlements").select("id, revoked_at").eq("user_id", userId).eq("book_id", bookId).maybeSingle();
  if (existing) await admin.from("entitlements").update({ revoked_at: null }).eq("id", existing.id);
  else await admin.from("entitlements").insert({ user_id: userId, book_id: bookId, source: "admin_grant" });
  revalidatePath(`/admin/customers/${userId}`);
}

export async function resetDownloadsAction(entitlementId: string, userId: string) {
  await assertAdmin();
  await createAdminClient().from("entitlements").update({ download_count: 0 }).eq("id", entitlementId);
  revalidatePath(`/admin/customers/${userId}`);
}

export async function setDownloadLimitAction(entitlementId: string, userId: string, form: FormData) {
  await assertAdmin();
  const v = String(form.get("limit") ?? "").trim();
  const limit = v === "" ? null : Number(v);
  if (limit !== null && (!Number.isInteger(limit) || limit < 0 || limit > 1000)) return;
  await createAdminClient().from("entitlements").update({ download_limit: limit }).eq("id", entitlementId);
  revalidatePath(`/admin/customers/${userId}`);
}

export async function toggleEntitlementAction(entitlementId: string, userId: string, revoke: boolean) {
  await assertAdmin();
  await createAdminClient().from("entitlements").update({ revoked_at: revoke ? new Date().toISOString() : null }).eq("id", entitlementId);
  revalidatePath(`/admin/customers/${userId}`);
}

/* ── Settings ────────────────────────────────────────────────────────── */

export async function saveSettingsAction(_prev: FormState, form: FormData): Promise<FormState> {
  await assertAdmin();
  const parsed = z
    .object({
      download_limit: z.coerce.number().int().min(1).max(100),
      subscription_download_limit: z.coerce.number().int().min(1).max(100),
      default_sample_pages: z.coerce.number().int().min(1).max(100),
      new_badge_days: z.coerce.number().int().min(1).max(365),
      membership_price_usd_cents: cents("Membership USD price"),
      membership_price_eur_cents: cents("Membership EUR price"),
      store_name: z.string().trim().min(1, "Store name is required.").max(60, "Store name can be at most 60 characters."),
      contact_email: z.union([z.literal(""), z.string().trim().regex(EMAIL_RE, "Contact email doesn’t look like an email address.").max(200)]),
      default_currency: z.enum(["USD", "EUR"], { error: "Choose USD or EUR." }),
    })
    .safeParse({
      download_limit: form.get("download_limit"),
      subscription_download_limit: form.get("subscription_download_limit"),
      default_sample_pages: form.get("default_sample_pages"),
      new_badge_days: form.get("new_badge_days"),
      membership_price_usd_cents: form.get("membership_price_usd"),
      membership_price_eur_cents: form.get("membership_price_eur"),
      store_name: form.get("store_name") ?? "",
      contact_email: String(form.get("contact_email") ?? "").trim(),
      default_currency: form.get("default_currency"),
    });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const admin = createAdminClient();
  const rows = Object.entries(parsed.data).map(([key, value]) => ({ key, value }));
  const { error } = await admin.from("settings").upsert(rows as never, { onConflict: "key" });
  if (error) return { error: error.message };
  refreshCatalog("/admin/settings");
  // The store name and contact email appear on every page.
  revalidatePath("/", "layout");
  return { ok: true, message: "Settings saved. New download limits apply to purchases without a custom limit." };
}

/* ── Orders ──────────────────────────────────────────────────────────── */

/**
 * Re-sends the "your books are ready" email for a paid order: a link to the buyer's
 * library, where downloads work as always (signed in, short-lived private links).
 * Optionally resets the download count for the order's books first.
 */
export async function resendDownloadEmailAction(orderId: string, _prev: FormState, form: FormData): Promise<FormState> {
  await assertAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return { error: "Order not found." };
  const admin = createAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select("id, email, user_id, status, kind, order_items(item_type, book_id, bundle_id, title)")
    .eq("id", orderId)
    .maybeSingle();
  if (!order) return { error: "Order not found." };
  if (order.kind !== "cart") return { error: "Membership orders have no books to re-send. Members download from their library." };
  if (order.status === "refunded") return { error: "This order was fully refunded, so the buyer no longer has access." };

  const items = order.order_items ?? [];
  const bookIds = new Set(items.filter((i) => i.item_type === "book" && i.book_id).map((i) => i.book_id!));
  const bundleIds = items.filter((i) => i.item_type === "bundle" && i.bundle_id).map((i) => i.bundle_id!);
  if (bundleIds.length) {
    const { data: inBundles } = await admin.from("bundle_items").select("book_id").in("bundle_id", bundleIds);
    for (const b of inBundles ?? []) bookIds.add(b.book_id);
  }
  if (!bookIds.size) return { error: "This order has no books in it." };

  let reset = 0;
  if (form.get("reset_downloads") === "on" && order.user_id) {
    const { data } = await admin
      .from("entitlements")
      .update({ download_count: 0 })
      .eq("user_id", order.user_id)
      .in("book_id", [...bookIds])
      .is("revoked_at", null)
      .select("id");
    reset = data?.length ?? 0;
  }

  const [{ data: books }, settings, store] = await Promise.all([
    admin.from("books").select("title").in("id", [...bookIds]),
    getSettings(),
    getStoreSettings(),
  ]);
  const email = booksReadyEmail({
    titles: (books ?? []).map((b) => b.title),
    libraryUrl: `${env.siteUrl}/library`,
    downloadLimit: settings.download_limit,
  });
  const sent = await sendEmail({ to: order.email, ...email, ...(hasContactEmail(store) ? { replyTo: store.contactEmail } : {}) });
  if (!sent.ok) {
    const resetNote = reset ? ` The download count was reset for ${reset} book${reset === 1 ? "" : "s"}.` : "";
    return {
      error:
        sent.error === "Email is not configured"
          ? `Email isn’t set up yet, so nothing was sent.${resetNote} Add a Resend API key to send emails.`
          : `The email could not be sent (${sent.error ?? "unknown error"}).${resetNote}`,
    };
  }
  revalidatePath(`/admin/orders/${orderId}`);
  if (order.user_id) revalidatePath(`/admin/customers/${order.user_id}`);
  return { ok: true, message: `Sent the download email to ${order.email}.${reset ? ` Download count reset for ${reset} book${reset === 1 ? "" : "s"}.` : ""}` };
}
