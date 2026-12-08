/**
 * Give (or remove) admin access for an existing account.
 *
 *   npm run make-admin -- someone@example.com
 *   npm run make-admin -- someone@example.com --remove
 *
 * The person must have signed up on the site first.
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local" });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const email = process.argv.slice(2).find((a) => a.includes("@"))?.toLowerCase();
const remove = process.argv.includes("--remove");
if (!email) {
  console.error("Usage: npm run make-admin -- you@example.com [--remove]");
  process.exit(1);
}

(async () => {
  const db = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await db.from("profiles").update({ role: remove ? "customer" : "admin" }).ilike("email", email).select("email, role");
  if (error) throw error;
  if (!data?.length) {
    console.error(`No account found for ${email}. Sign up on the site first, then run this again.`);
    process.exit(1);
  }
  console.log(`${data[0].email} is now ${data[0].role === "admin" ? "an admin" : "a regular customer"}.`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
