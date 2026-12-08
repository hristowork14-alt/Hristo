#!/usr/bin/env node
/**
 * Apply a .sql file to the Neon database over HTTPS (works where port 5432 is blocked).
 *   node scripts/db-apply.mjs db/schema.sql
 * Reads DATABASE_URL from the environment.
 */
import { neon } from "@neondatabase/serverless";
import { readFileSync } from "node:fs";

/** Split SQL into statements, respecting quotes, comments and $tag$ bodies. */
export function splitSql(text) {
  const out = [];
  let cur = "";
  let i = 0;
  let dollar = null;
  while (i < text.length) {
    const ch = text[i];
    if (dollar) {
      if (text.startsWith(dollar, i)) {
        cur += dollar;
        i += dollar.length;
        dollar = null;
      } else {
        cur += ch;
        i++;
      }
      continue;
    }
    if (ch === "-" && text[i + 1] === "-") {
      const end = text.indexOf("\n", i);
      i = end === -1 ? text.length : end;
      continue;
    }
    if (ch === "'") {
      let j = i + 1;
      while (j < text.length && !(text[j] === "'" && text[j + 1] !== "'")) j += text[j] === "'" ? 2 : 1;
      cur += text.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    if (ch === "$") {
      const m = text.slice(i).match(/^\$[A-Za-z_]*\$/);
      if (m) {
        dollar = m[0];
        cur += dollar;
        i += dollar.length;
        continue;
      }
    }
    if (ch === ";") {
      if (cur.trim()) out.push(cur.trim());
      cur = "";
      i++;
      continue;
    }
    cur += ch;
    i++;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/db-apply.mjs <file.sql>");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}
const sql = neon(process.env.DATABASE_URL);
const statements = splitSql(readFileSync(file, "utf8"));
const queries = statements.map((s) => sql.query(s));
await sql.transaction(queries);
console.log(`Applied ${statements.length} statements from ${file} in one transaction.`);
