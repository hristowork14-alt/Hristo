import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { AdminHeader, Notice, Pill, Table, Td } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { coverUrl } from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate, formatPrice } from "@/lib/utils";

export const metadata = { title: "Books" };

export default async function AdminBooks({ searchParams }: PageProps<"/admin/books">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 120) : "";
  const status = sp.status === "published" || sp.status === "draft" ? sp.status : "";
  const admin = createAdminClient();
  let booksQuery = admin
    .from("catalog_books")
    .select("id, slug, title, author, genre_slug, price_usd_cents, price_eur_cents, is_published, published_at, is_new, is_bestseller, is_featured, is_demo, cover_path, review_count, avg_rating, sample_path")
    .order("created_at", { ascending: false });
  if (q) {
    const term = q.replace(/[%,()*\\]/g, "");
    booksQuery = booksQuery.or(`title.ilike.*${term}*,slug.ilike.*${term}*,author.ilike.*${term}*`);
  }
  if (status) booksQuery = booksQuery.eq("is_published", status === "published");
  const [{ data: books }, { data: ents }] = await Promise.all([booksQuery, admin.from("entitlements").select("book_id")]);
  const owners = new Map<string, number>();
  for (const e of ents ?? []) owners.set(e.book_id, (owners.get(e.book_id) ?? 0) + 1);
  const demoCount = (books ?? []).filter((b) => b.is_demo).length;

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Books"
        intro="Create, edit, publish and price your titles. Upload a PDF and the free sample is generated for you."
        actions={
          <Link href="/admin/books/new" className="btn btn-gold">
            <Plus className="h-4 w-4" aria-hidden /> New book
          </Link>
        }
      />
      {sp.deleted ? <Notice kind="ok">Book deleted.</Notice> : null}
      {demoCount ? (
        <p className="rounded-xl border border-dashed border-gold/60 px-4 py-3 text-sm text-muted">
          {demoCount} demo title{demoCount > 1 ? "s" : ""} from the seed data. Remove them before launch with <code className="font-mono text-ink">npm run seed:remove</code> or delete them here.
        </p>
      ) : null}
      <form className="flex flex-wrap gap-3" role="search">
        <input name="q" defaultValue={q} placeholder="Search title, slug or author" aria-label="Search books" className="field max-w-xs" />
        <select name="status" defaultValue={status} aria-label="Status" className="field max-w-[180px]">
          <option value="">All books</option>
          <option value="published">Published</option>
          <option value="draft">Drafts</option>
        </select>
        <button className="btn btn-ghost">Filter</button>
        {q || status ? (
          <Link href="/admin/books" className="self-center text-sm font-semibold text-gold hover:underline">
            Clear
          </Link>
        ) : null}
      </form>
      {q || status ? (
        <p className="text-sm text-muted">
          {books?.length ?? 0} book{books?.length === 1 ? "" : "s"} found.
        </p>
      ) : null}
      <Table head={["", "Title", "Genre", "Price", "Status", "Badges", "Owners", "Reviews"]} empty={!books?.length}>
        {(books ?? []).map((b) => (
          <tr key={b.id} className="hover:bg-surface">
            <Td className="w-14">
              <div className="relative h-14 w-10 overflow-hidden rounded bg-bg-3">{b.cover_path ? <Image src={coverUrl(b.cover_path)!} alt="" fill sizes="40px" className="object-cover" /> : null}</div>
            </Td>
            <Td>
              <Link href={`/admin/books/${b.id}`} className="font-semibold hover:text-gold">
                {b.title}
              </Link>
              <p className="text-xs text-faint">
                /{b.slug} · {b.author}
              </p>
            </Td>
            <Td className="capitalize text-muted">{b.genre_slug?.replace("-", " ")}</Td>
            <Td className="whitespace-nowrap">
              {formatPrice(b.price_usd_cents ?? 0, "USD")}
              <br />
              <span className="text-muted">{formatPrice(b.price_eur_cents ?? 0, "EUR")}</span>
            </Td>
            <Td>
              {b.is_published ? <Pill tone="success">Published</Pill> : <Pill>Draft</Pill>}
              <p className="mt-1 text-xs text-faint">{b.published_at ? formatDate(b.published_at) : ""}</p>
              {!b.sample_path ? <p className="mt-1 text-xs text-danger">No sample</p> : null}
            </Td>
            <Td>
              <div className="flex flex-wrap gap-1">
                {b.is_new ? <Pill tone="gold">New</Pill> : null}
                {b.is_bestseller ? <Pill tone="gold">Bestseller</Pill> : null}
                {b.is_featured ? <Pill>Featured</Pill> : null}
                {b.is_demo ? <Pill>Demo</Pill> : null}
              </div>
            </Td>
            <Td>{owners.get(b.id!) ?? 0}</Td>
            <Td>{b.review_count ? `${Number(b.avg_rating).toFixed(1)} ★ (${b.review_count})` : "—"}</Td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
