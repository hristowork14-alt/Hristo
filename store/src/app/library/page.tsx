import type { Metadata } from "next";
import { Crown, Library as LibraryIcon } from "lucide-react";
import { BookCover } from "@/components/books/BookCover";
import { DownloadButton } from "@/components/library/DownloadButton";
import { TLink } from "@/components/motion/PageTurn";
import { brand } from "@/config/brand";
import { requireUser } from "@/lib/auth";
import { getAllBooks } from "@/lib/data/catalog";
import { getEntitlements, getSubscription, getSubscriptionDownloadCounts, isSubscriptionActive } from "@/lib/data/library";
import { getSettings } from "@/lib/data/settings";
import { periodStart } from "@/lib/books/delivery";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "My Library", robots: { index: false } };

export default async function LibraryPage({ searchParams }: PageProps<"/library">) {
  const user = await requireUser("/library");
  const [ents, sub, settings, catalog, sp] = await Promise.all([getEntitlements(user.id), getSubscription(user.id), getSettings(), getAllBooks(), searchParams]);
  const member = sub ? isSubscriptionActive(sub) : false;

  // Owned books can be unpublished later — they still belong to the reader.
  const admin = createAdminClient();
  const ownedIds = ents.map((e) => e.book_id);
  const { data: ownedBooks } = ownedIds.length
    ? await admin.from("books").select("id, slug, title, subtitle, cover_path, accent_color, is_published, page_count").in("id", ownedIds)
    : { data: [] };
  const bookById = new Map((ownedBooks ?? []).map((b) => [b.id, b]));
  const owned = ents.map((e) => ({ e, b: bookById.get(e.book_id) })).filter((x): x is { e: (typeof ents)[number]; b: NonNullable<ReturnType<typeof bookById.get>> } => Boolean(x.b));

  const memberCounts = member && sub ? await getSubscriptionDownloadCounts(user.id, periodStart(sub)) : new Map<string, number>();
  const memberBooks = member ? catalog.filter((b) => !ownedIds.includes(b.id)) : [];

  return (
    <div className="container-luxe pb-28 pt-32 md:pt-40">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <span className="eyebrow">
            <LibraryIcon className="h-3.5 w-3.5" aria-hidden /> My Library
          </span>
          <h1 className="display mt-6 text-[clamp(2.4rem,6vw,5rem)] text-ink">Your shelf.</h1>
          <p className="mt-4 max-w-xl text-muted">
            Every download is a fresh copy stamped with <span className="text-ink">{user.email}</span>. Links work for two minutes, so the file is always yours alone.
          </p>
        </div>
        {member && sub ? (
          <div className="glass rounded-2xl px-5 py-4 text-sm">
            <p className="flex items-center gap-2 font-semibold text-ink">
              <Crown className="h-4 w-4 text-gold" aria-hidden /> {brand.membershipName} member
            </p>
            <p className="mt-1 text-muted">{sub.cancel_at_period_end || sub.ends_at ? `Access until ${formatDate(sub.ends_at ?? sub.current_period_end)}` : `Renews ${formatDate(sub.current_period_end)}`}</p>
          </div>
        ) : null}
      </header>

      {sp.password === "updated" ? (
        <p role="status" className="mt-6 text-sm font-semibold text-success">
          Your password has been updated.
        </p>
      ) : null}

      <section aria-labelledby="owned" className="mt-14">
        <h2 id="owned" className="font-display text-2xl font-bold text-ink">
          Books you own <span className="text-muted">({owned.length})</span>
        </h2>
        {owned.length === 0 ? (
          <div className="glass mt-6 rounded-[28px] px-6 py-14 text-center">
            <p className="font-display text-2xl font-bold text-ink">{member ? "Nothing bought separately yet." : "Your library is empty — for now."}</p>
            <p className="mx-auto mt-2 max-w-md text-muted">
              {member ? "As a member you can download every title below." : "Buy a book or join the membership, and it will appear here instantly."}
            </p>
            {!member ? (
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <TLink href="/books" className="btn btn-gold">
                  Browse books
                </TLink>
                <TLink href="/pricing" className="btn btn-ghost">
                  See membership
                </TLink>
              </div>
            ) : null}
          </div>
        ) : (
          <ul className="mt-8 grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-3 lg:grid-cols-4">
            {owned.map(({ e, b }) => {
              const limit = e.download_limit ?? settings.download_limit;
              return (
                <li key={e.id} className="flex flex-col">
                  <TLink href={b.is_published ? `/books/${b.slug}` : "#"} className="block" tabIndex={-1} aria-hidden>
                    <BookCover book={b} sizes="260px" />
                  </TLink>
                  <h3 className="mt-4 font-display text-base font-bold leading-snug text-ink">{b.title}</h3>
                  <p className="mt-1 text-xs text-faint">
                    {e.source === "bundle" ? "From a bundle" : e.source === "admin_grant" ? "Gift from us" : "Purchased"} · {formatDate(e.created_at)}
                  </p>
                  <DownloadButton className="mt-4" bookId={b.id} title={b.title} remaining={Math.max(0, limit - e.download_count)} limitLabel={`of ${limit} downloads left`} />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {member ? (
        <section aria-labelledby="member-books" className="mt-20">
          <h2 id="member-books" className="font-display text-2xl font-bold text-ink">
            Included in your membership <span className="text-muted">({memberBooks.length})</span>
          </h2>
          <p className="mt-2 text-sm text-muted">Download any title while your membership is active — up to {settings.subscription_download_limit} copies of each book per billing month.</p>
          <ul className="mt-8 grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-3 lg:grid-cols-4">
            {memberBooks.map((b) => {
              const left = Math.max(0, settings.subscription_download_limit - (memberCounts.get(b.id) ?? 0));
              return (
                <li key={b.id} className="flex flex-col">
                  <TLink href={`/books/${b.slug}`} className="block" tabIndex={-1} aria-hidden>
                    <BookCover book={b} sizes="260px" />
                  </TLink>
                  <h3 className="mt-4 font-display text-base font-bold leading-snug text-ink">{b.title}</h3>
                  <DownloadButton className="mt-4" bookId={b.id} title={b.title} remaining={left} limitLabel="downloads left this month" />
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
