import Link from "next/link";
import { AdminHeader, Pill, Table, Td } from "@/components/admin/ui";
import { DeleteReviewButton } from "@/components/reviews/DeleteReviewButton";
import { Stars } from "@/components/ui/Stars";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Reviews" };

export default async function AdminReviews() {
  await requireAdmin();
  const { data } = await createAdminClient()
    .from("reviews")
    .select("id, rating, title, body, display_name, verified_via, created_at, user_id, books(title, slug)")
    .order("created_at", { ascending: false })
    .limit(300);
  return (
    <div className="space-y-6">
      <AdminHeader title="Reviews" intro="Reviews publish instantly and can only come from verified buyers or active members. Delete anything abusive or off-topic." />
      <Table head={["Book", "Rating", "Review", "By", "Date", ""]} empty={!data?.length}>
        {(data ?? []).map((r) => {
          const book = r.books as { title: string; slug: string } | null;
          return (
            <tr key={r.id}>
              <Td>
                {book ? (
                  <a href={`/books/${book.slug}#reviews`} className="font-semibold hover:text-gold" target="_blank" rel="noreferrer">
                    {book.title}
                  </a>
                ) : null}
              </Td>
              <Td>
                <Stars value={r.rating} size={12} />
              </Td>
              <Td className="max-w-md">
                {r.title ? <p className="font-semibold">{r.title}</p> : null}
                <p className="line-clamp-3 text-muted">{r.body}</p>
              </Td>
              <Td>
                <Link href={`/admin/customers/${r.user_id}`} className="hover:text-gold">
                  {r.display_name ?? "Reader"}
                </Link>
                <p className="mt-1">
                  <Pill>{r.verified_via === "membership" ? "Member" : "Buyer"}</Pill>
                </p>
              </Td>
              <Td className="whitespace-nowrap text-muted">{formatDate(r.created_at)}</Td>
              <Td>
                <DeleteReviewButton id={r.id} slug={book?.slug} />
              </Td>
            </tr>
          );
        })}
      </Table>
    </div>
  );
}
