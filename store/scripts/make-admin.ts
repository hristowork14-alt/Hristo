/**
 * Give (or remove) admin access for an existing account.
 *
 *   npm run make-admin -- someone@example.com
 *   npm run make-admin -- someone@example.com --remove
 *
 * The person must have signed up on the site first.
 */
import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";

config({ path: ".env.local" });

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Missing DATABASE_URL in .env.local");
  process.exit(1);
}

const email = process.argv.slice(2).find((a) => a.includes("@"))?.toLowerCase();
const remove = process.argv.includes("--remove");
if (!email) {
  console.error("Usage: npm run make-admin -- you@example.com [--remove]");
  process.exit(1);
}

(async () => {
  const sql = neon(url);
  const users = await sql`select id, email, name from neon_auth."user" where lower(email) = ${email} limit 1`;
  if (!users.length) {
    console.error(`No account found for ${email}. Sign up on the site first, then run this again.`);
    process.exit(1);
  }
  const u = users[0] as { id: string; email: string; name: string | null };
  const role = remove ? "customer" : "admin";
  const display = (u.name?.trim() || u.email.split("@")[0]).slice(0, 60);
  await sql`insert into public.profiles (id, email, display_name, role) values (${u.id}, ${u.email}, ${display}, ${role})
            on conflict (id) do update set role = excluded.role, email = excluded.email`;
  console.log(`${u.email} is now ${role === "admin" ? "an admin" : "a regular customer"}.`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
