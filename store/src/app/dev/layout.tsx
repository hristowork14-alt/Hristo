import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { simulatorAllowed } from "@/lib/payments/simulator";

export const metadata = { robots: { index: false } };

/** Development-only pages. They 404 everywhere except localhost with PAYMENTS_PROVIDER=simulator. */
export default async function DevLayout({ children }: LayoutProps<"/dev">) {
  const h = await headers();
  if (!simulatorAllowed(h.get("host"))) notFound();
  return (
    <div className="container-luxe pb-28 pt-32 md:pt-40">
      <p className="mx-auto mb-8 max-w-xl rounded-full border border-dashed border-gold/70 px-4 py-2 text-center text-xs font-bold uppercase tracking-[0.16em] text-gold">
        Test mode · local payment simulator · no real money moves
      </p>
      {children}
    </div>
  );
}
