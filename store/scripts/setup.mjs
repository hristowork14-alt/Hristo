#!/usr/bin/env node
/**
 * One-command local setup:  npm run setup
 *
 *   1. installs packages (first run only)
 *   2. starts the local Supabase database in Docker
 *   3. writes .env.local with the local keys and the test payment simulator
 *   4. loads the 8 sample books
 *
 * Safe to run again. An existing .env.local is kept unless you pass --fresh-env.
 * Uses only Node's built-in modules so it works before "npm install".
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = join(root, ".env.local");
const freshEnv = process.argv.includes("--fresh-env");

function step(text) {
  console.log(`\n▸ ${text}`);
}

function fail(text) {
  console.error(`\n✖ ${text}\n`);
  process.exit(1);
}

function run(command, { capture = false } = {}) {
  const result = spawnSync(command, {
    cwd: root,
    shell: true,
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
    encoding: "utf8",
  });
  return { ok: result.status === 0, out: result.stdout ?? "", err: result.stderr ?? "" };
}

const [major] = process.versions.node.split(".").map(Number);
if (major < 20) fail(`Node.js 20 or newer is needed (you have ${process.versions.node}). Install the LTS version from nodejs.org.`);

if (!existsSync(join(root, "node_modules"))) {
  step("Installing packages (first run only, takes a minute or two)…");
  if (!run("npm install").ok) fail("npm install failed. Check your internet connection and try again.");
}

step("Checking Docker…");
if (!run("docker info", { capture: true }).ok) {
  fail("Docker isn't running. Open Docker Desktop, wait until it says it's running, then run this again.");
}

step("Starting the local database (the first start downloads images and can take a few minutes)…");
if (!run("npx supabase start").ok) fail("The local database didn't start. Make sure Docker Desktop is running, then try again.");

const status = run("npx supabase status -o env", { capture: true });
if (!status.ok) fail("Couldn't read the local database keys.");
const vars = Object.fromEntries(
  status.out
    .split(/\r?\n/)
    .map((line) => line.match(/^([A-Z0-9_]+)="?(.*?)"?$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2]]),
);
const url = vars.API_URL;
const publishable = vars.PUBLISHABLE_KEY || vars.ANON_KEY;
const secret = vars.SECRET_KEY || vars.SERVICE_ROLE_KEY;
if (!url || !publishable || !secret) fail("The local database keys were missing from `supabase status`.");

if (existsSync(envPath) && !freshEnv) {
  step(".env.local already exists, so it was left as it is (run with --fresh-env to rewrite it).");
} else {
  step("Writing .env.local…");
  writeFileSync(
    envPath,
    `# Local development settings, written by "npm run setup". Never commit this file.
NEXT_PUBLIC_SITE_URL=http://localhost:3000

# Supabase (local database in Docker)
NEXT_PUBLIC_SUPABASE_URL=${url}
NEXT_PUBLIC_SUPABASE_ANON_KEY=${publishable}
SUPABASE_SERVICE_ROLE_KEY=${secret}

# Payments: "simulator" is a fake checkout that only works on localhost.
# Switch to "stripe" and add your test keys to use real Stripe test mode.
PAYMENTS_PROVIDER=simulator
STRIPE_SECRET_KEY=
# Random secret the simulator uses to sign its fake payment events.
# When you switch to Stripe, replace it with the one "stripe listen" prints.
STRIPE_WEBHOOK_SECRET=whsec_local_${randomBytes(24).toString("hex")}
STRIPE_MANAGED_PAYMENTS=true

# Email: leave RESEND_API_KEY empty to save emails into the .outbox folder instead of sending.
RESEND_API_KEY=
EMAIL_FROM="Novellum <onboarding@resend.dev>"
CONTACT_INBOX=
`,
  );
}

step("Loading the sample books…");
if (!run("npm run seed").ok) fail("Loading the sample books failed. Run `npm run seed` to see the error.");

console.log(`
✔ All set.

  Start the store:   npm run dev
  Then open:         http://localhost:3000

  Make yourself an admin: create an account on the site, then run
    npm run make-admin -- you@example.com

  Test emails are saved in the .outbox folder.
  Local database dashboard: http://127.0.0.1:54323
`);
