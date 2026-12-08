import { NextResponse, type NextRequest } from "next/server";
import { neonAuth } from "@/lib/neon-auth";

const PRIVATE = ["/account", "/library", "/admin"];
const isPrivate = (path: string) => PRIVATE.some((p) => path === p || path.startsWith(`${p}/`));

/**
 * - Private areas (/account, /library, /admin): check the session, refresh its
 *   cookie, and send signed-out visitors to /login?next=… .
 * - Coming back from Google: finish the sign-in (the URL carries a one-time verifier).
 * - Everything else passes straight through.
 */
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const returningFromOAuth = request.nextUrl.searchParams.has("neon_auth_session_verifier");
  if (!returningFromOAuth && !isPrivate(path)) return NextResponse.next();

  const loginUrl = `/login?next=${encodeURIComponent(path + request.nextUrl.search)}`;
  const guard = neonAuth.middleware({
    loginUrl,
    // When finishing an OAuth sign-in on a public page, don't force a login.
    publicRoutes: isPrivate(path) ? [] : [path],
  });
  const res = await guard(request);
  // The guard copies the original query onto the login URL; keep only ?next=.
  const location = res.headers.get("location");
  if (location && res.status >= 300 && res.status < 400) {
    const to = new URL(location, request.url);
    if (to.pathname === "/login") {
      to.search = `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
      res.headers.set("location", to.toString());
    }
  }
  return res;
}

export const config = {
  matcher: [
    // Skip static files, images, the auth API and the payment webhook (it must receive the raw body untouched).
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|api/auth|api/webhooks|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|pdf|woff2?)$).*)",
  ],
};
