import { NextResponse, type NextRequest } from "next/server";
import { neonAuth } from "@/lib/neon-auth";
import { safeNext } from "@/lib/utils";

export async function POST(req: NextRequest) {
  // Optional same-site destination (e.g. back to sign-in to switch accounts).
  let to = "/";
  try {
    const next = (await req.formData()).get("next");
    if (typeof next === "string") to = safeNext(next);
  } catch {
    /* no form body */
  }
  try {
    await neonAuth.signOut();
  } catch (e) {
    console.warn("[auth] sign-out", e);
  }
  return NextResponse.redirect(new URL(to, req.nextUrl.origin), { status: 303 });
}
