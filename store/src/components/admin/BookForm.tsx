"use client";

import { useActionState, useState, useTransition } from "react";
import { deleteBookAction, regenerateSampleAction, saveBookAction, type FormState } from "@/app/admin/actions";
import { FileUpload } from "@/components/admin/FileUpload";
import { Notice } from "@/components/admin/ui";
import { brand } from "@/config/brand";
import { coverUrl } from "@/lib/storage";
import { slugify } from "@/lib/utils";

export interface BookFormValues {
  id?: string;
  title: string;
  slug: string;
  subtitle: string;
  author?: string;
  description: string;
  genre_slug: string;
  tags: string[];
  price_usd_cents: number;
  price_eur_cents: number;
  sample_pages: number;
  new_badge: "auto" | "on" | "off";
  is_bestseller: boolean;
  is_featured: boolean;
  is_published: boolean;
  accent_color: string | null;
  cover_path: string | null;
  pdf_path: string | null;
  sample_path?: string | null;
  page_count?: number | null;
  is_demo?: boolean;
}

const money = (c: number) => (c / 100).toFixed(2);

export function BookForm({ book, genres, ownedBy, newBadgeDays }: { book: BookFormValues; genres: { slug: string; name: string }[]; ownedBy: number; newBadgeDays: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveBookAction, {});
  const [title, setTitle] = useState(book.title);
  const [slug, setSlug] = useState(book.slug);
  const [slugTouched, setSlugTouched] = useState(Boolean(book.id));
  const [cover, setCover] = useState(book.cover_path);
  const [side, setSide] = useState<FormState>({});
  const [busy, start] = useTransition();

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 xl:grid-cols-[minmax(0,1fr)_320px]">
      <form action={action} className="space-y-6">
        {book.id ? <input type="hidden" name="id" value={book.id} /> : null}
        {state.error ? <Notice kind="error">{state.error}</Notice> : state.ok ? <Notice kind="ok">{state.message}</Notice> : null}

        <div className="grid gap-5 md:grid-cols-2">
          <label className="block md:col-span-2">
            <span className="label">Title *</span>
            <input
              name="title"
              required
              maxLength={160}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (!slugTouched) setSlug(slugify(e.target.value));
              }}
              className="field mt-2"
            />
          </label>
          <label className="block md:col-span-2">
            <span className="label">Subtitle</span>
            <input name="subtitle" maxLength={240} defaultValue={book.subtitle} className="field mt-2" />
          </label>
          <label className="block md:col-span-2">
            <span className="label">Author</span>
            <input name="author" required minLength={2} maxLength={80} defaultValue={book.author || brand.imprint} className="field mt-2" />
            <span className="mt-1 block text-xs text-faint">
              Shown as the book’s author. Use the imprint ({brand.imprint}) or a pen name you’re allowed to use — never an invented human author.
            </span>
          </label>
          <label className="block">
            <span className="label">URL slug</span>
            <input
              name="slug"
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              className="field mt-2 font-mono text-sm"
            />
            <span className="mt-1 block text-xs text-faint">/books/{slugify(slug || title) || "…"}</span>
          </label>
          <label className="block">
            <span className="label">Genre *</span>
            <select name="genre_slug" defaultValue={book.genre_slug} className="field mt-2" required>
              <option value="">Choose…</option>
              {genres.map((g) => (
                <option key={g.slug} value={g.slug}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block md:col-span-2">
            <span className="label">Description</span>
            <textarea name="description" rows={7} defaultValue={book.description} className="field mt-2" placeholder="Leave a blank line between paragraphs." />
          </label>
          <label className="block md:col-span-2">
            <span className="label">Tags (comma separated)</span>
            <input name="tags" defaultValue={book.tags.join(", ")} className="field mt-2" placeholder="leadership, habits, focus" />
          </label>
          <label className="block">
            <span className="label">Price in USD *</span>
            <input name="price_usd" inputMode="decimal" required defaultValue={money(book.price_usd_cents)} className="field mt-2" />
          </label>
          <label className="block">
            <span className="label">Price in EUR *</span>
            <input name="price_eur" inputMode="decimal" required defaultValue={money(book.price_eur_cents)} className="field mt-2" />
          </label>
          <label className="block">
            <span className="label">Free sample pages</span>
            <input name="sample_pages" type="number" min={1} max={100} defaultValue={book.sample_pages} className="field mt-2" />
            <span className="mt-1 block text-xs text-faint">The sample is rebuilt automatically when you save.</span>
          </label>
          <label className="block">
            <span className="label">Accent colour (for 3D/placeholder)</span>
            <input name="accent_color" defaultValue={book.accent_color ?? ""} placeholder="#1b2a5a" className="field mt-2 font-mono text-sm" />
          </label>
        </div>

        <fieldset className="rounded-2xl border border-line p-5">
          <legend className="label px-2">Badges & visibility</legend>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="text-sm text-ink">“New” badge</span>
              <select name="new_badge" defaultValue={book.new_badge} className="field mt-2">
                <option value="auto">Automatic (first {newBadgeDays} days after publishing)</option>
                <option value="on">Always show</option>
                <option value="off">Never show</option>
              </select>
            </label>
            <div className="space-y-3 pt-1">
              <label className="flex items-center gap-3 text-sm text-ink">
                <input type="checkbox" name="is_bestseller" defaultChecked={book.is_bestseller} className="h-4 w-4 accent-[var(--gold)]" /> Bestseller badge
              </label>
              <label className="flex items-center gap-3 text-sm text-ink">
                <input type="checkbox" name="is_featured" defaultChecked={book.is_featured} className="h-4 w-4 accent-[var(--gold)]" /> Featured on the home page
              </label>
              <label className="flex items-center gap-3 text-sm font-semibold text-ink">
                <input type="checkbox" name="is_published" defaultChecked={book.is_published} className="h-4 w-4 accent-[var(--gold)]" /> Published (visible in the store)
              </label>
            </div>
          </div>
        </fieldset>

        <div className="grid gap-5 md:grid-cols-2">
          <FileUpload kind="cover" name="cover_path" initialPath={book.cover_path} label="Cover image" help="2:3 portrait, e.g. 1600×2400 WebP or JPG" onUploaded={setCover} />
          <FileUpload kind="pdf" name="pdf_path" initialPath={book.pdf_path} label="Book PDF (private)" help="Stored privately. Buyers only get watermarked copies." />
        </div>

        <div className="flex flex-wrap gap-3 border-t border-line pt-6">
          <button type="submit" disabled={pending} className="btn btn-gold disabled:opacity-60">
            {pending ? "Saving…" : book.id ? "Save changes" : "Create book"}
          </button>
          {book.id ? (
            <a href={`/books/${book.slug}`} target="_blank" rel="noreferrer" className="btn btn-ghost">
              View in store
            </a>
          ) : null}
        </div>
      </form>

      <aside className="space-y-5">
        <div className="rounded-2xl border border-line p-4">
          <p className="label">Cover preview</p>
          <div className="mt-3 aspect-[2/3] overflow-hidden rounded-[6px_12px_12px_6px] bg-bg-3">
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={coverUrl(cover) ?? ""} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-faint">No cover</div>
            )}
          </div>
        </div>
        {book.id ? (
          <div className="space-y-3 rounded-2xl border border-line p-4 text-sm">
            <p className="text-muted">
              Pages: <span className="text-ink">{book.page_count ?? "—"}</span> · Sample: <span className="text-ink">{book.sample_path ? "ready" : "not built"}</span>
            </p>
            <p className="text-muted">
              Owned by <span className="text-ink">{ownedBy}</span> reader{ownedBy === 1 ? "" : "s"}
            </p>
            {book.is_demo ? <p className="text-gold">Demo title (seed data)</p> : null}
            <button type="button" disabled={busy} className="btn btn-ghost w-full justify-center !py-2" onClick={() => start(async () => setSide(await regenerateSampleAction(book.id!)))}>
              Rebuild free sample
            </button>
            <button
              type="button"
              disabled={busy}
              className="btn w-full justify-center border border-danger/50 !py-2 text-danger hover:bg-danger/10"
              onClick={() => {
                if (confirm("Delete this book permanently? This only works if nobody owns it.")) start(async () => setSide((await deleteBookAction(book.id!)) ?? {}));
              }}
            >
              Delete book
            </button>
            {side.error ? <Notice kind="error">{side.error}</Notice> : side.ok ? <Notice kind="ok">{side.message}</Notice> : null}
          </div>
        ) : null}
      </aside>
    </div>
  );
}
