import { NextResponse, type NextRequest } from "next/server";
import { neonAuth } from "@/lib/neon-auth";

export async function POST(req: NextRequest) {
  try {
    await neonAuth.signOut();
  } catch (e) {
    console.warn("[auth] sign-out", e);
  }
  return NextResponse.redirect(new URL("/", req.nextUrl.origin), { status: 303 });
}
