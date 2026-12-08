#!/usr/bin/env node
/**
 * One-command local setup:  npm run setup
 *
 *   1. installs packages (first run only)
 *   2. creates the database tables in your Neon project (first run only)
 *   3. loads the 8 sample books
 *
 * Needs a filled-in .env.local (see .env.example). Safe to run again.
 * Uses only Node's built-in modules so it works before "npm install".
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = join(root, ".env.local");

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

if (!existsSync(envPath)) {
  fail(`.env.local is missing. Copy .env.example to .env.local and fill in the Neon values
  (Neon console → your project → Connect / Auth / Data API / Storage), then run this again.`);
}

step("Creating the database tables (safe to skip if they already exist)…");
const applied = run("npm run db:apply", { capture: true });
if (!applied.ok && !/already exists/.test(applied.err + applied.out)) fail(`Creating tables failed:\n${applied.err || applied.out}`);

step("Loading the sample books…");
if (!run("npm run seed").ok) fail("Loading the sample books failed. Run `npm run seed` to see the error.");

console.log(`
✔ All set.

  Start the store:   npm run dev
  Then open:         http://localhost:3000

  Make yourself an admin: create an account on the site, then run
    npm run make-admin -- you@example.com

  Test emails are saved in the .outbox folder.
`);
