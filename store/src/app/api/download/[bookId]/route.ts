import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/auth";
import { createDelivery, DeliveryError } from "@/lib/books/delivery";

export const runtime = "nodejs";

/** POST only (so link previews and prefetchers can't use up downloads). Returns a 2-minute private link. */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/download/[bookId]">) {
  const { bookId } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(bookId)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  // Same-origin check (defence in depth on top of SameSite cookies).
  const origin = req.headers.get("origin");
  if (origin && origin !== req.nextUrl.origin) return NextResponse.json({ error: "Bad origin" }, { status: 403 });

  const user = await getUser();
  if (!user?.email) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  try {
    const d = await createDelivery({ id: user.id, email: user.email }, bookId);
    return NextResponse.json(d, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof DeliveryError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[download] failed", err);
    return NextResponse.json({ error: "We couldn't prepare your file. Please try again." }, { status: 500 });
  }
}
