import type { Metadata } from "next";
import { CheckCircle2, Loader2 } from "lucide-react";
import { ClearCart } from "@/app/checkout/success/ClearCart";
import { SuccessPoller } from "@/app/checkout/success/SuccessPoller";
import { TLink } from "@/components/motion/PageTurn";
import { brand } from "@/config/brand";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Thank you", robots: { index: false } };

export default async function SuccessPage({ searchParams }: PageProps<"/checkout/success">) {
  const sp = await searchParams;
  const sessionId = typeof sp.session === "string" ? sp.session : "";
  const user = await requireUser(`/checkout/success?session=${sessionId}`);
  const admin = createAdminClient();
  const { data: s } = /^[0-9a-f-]{36}$/.test(sessionId)
    ? await admin.from("checkout_sessions").select("id, kind, status, user_id, items").eq("id", sessionId).maybeSingle()
    : { data: null };
  const mine = s && s.user_id === user.id ? s : null;
  const done = mine?.status === "completed";
  const items = ((mine?.items as { title: string }[]) ?? []).map((i) => i.title);

  return (
    <div className="container-luxe flex min-h-[80vh] items-center justify-center pb-24 pt-32">
      <div className="glass-strong metal-border w-full max-w-xl rounded-[32px] p-8 text-center md:p-12">
        {done && mine?.kind === "cart" ? <ClearCart /> : null}
        {done ? <CheckCircle2 className="mx-auto h-14 w-14 text-gold" aria-hidden /> : <Loader2 className="mx-auto h-14 w-14 animate-spin text-gold" aria-hidden />}
        <h1 className="mt-6 font-display text-3xl font-bold text-ink md:text-4xl">
          {!mine ? "Thank you" : done ? (mine.kind === "subscription" ? `Welcome to ${brand.membershipName}` : "Your books are ready") : "Confirming your payment…"}
        </h1>
        <p className="mt-4 text-muted" role="status" aria-live="polite">
          {!mine
            ? "If you just paid, your books will appear in your library within a minute."
            : done
              ? mine.kind === "subscription"
                ? "Every book in the library is now yours to read and download while your membership is active."
                : `${items.length > 1 ? `${items.length} items are` : `“${items[0] ?? "Your book"}” is`} now in your library. A confirmation is on its way to your inbox.`
              : "This usually takes a few seconds."}
        </p>
        {mine && !done ? <SuccessPoller /> : null}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <TLink href="/library" className="btn btn-gold">
            Go to my library
          </TLink>
          <TLink href="/books" className="btn btn-ghost">
            Keep browsing
          </TLink>
        </div>
      </div>
    </div>
  );
}
