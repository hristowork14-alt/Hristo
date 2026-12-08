import "server-only";
import { createNeonAuth } from "@neon/auth/next/server";

/**
 * Neon Auth (managed Better Auth). Accounts live in the `neon_auth` schema of
 * our Neon database. Cookies use SameSite=Lax so a visitor stays signed in when
 * coming back from the payment page or from Google.
 */
export const neonAuth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL ?? "",
  cookies: {
    secret: process.env.NEON_AUTH_COOKIE_SECRET ?? "",
    sameSite: "lax",
  },
});
