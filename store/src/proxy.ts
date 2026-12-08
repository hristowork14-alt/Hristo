import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Skip static files, images and the payment webhook (it must receive the raw body untouched).
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|api/webhooks|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|pdf|woff2?)$).*)",
  ],
};
