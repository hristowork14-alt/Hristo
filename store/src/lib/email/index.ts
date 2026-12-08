import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { Resend } from "resend";
import { env } from "@/lib/env";

export interface EmailMessage {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

let resend: Resend | null = null;

/**
 * Sends an email through Resend. Without RESEND_API_KEY (local development)
 * the email is written to the `.outbox/` folder instead so you can open it.
 */
export async function sendEmail(msg: EmailMessage): Promise<{ ok: boolean; id?: string; error?: string }> {
  if (!env.resendApiKey) {
    if (process.env.VERCEL) {
      console.warn("[email] RESEND_API_KEY missing — email not sent:", msg.subject);
      return { ok: false, error: "Email is not configured" };
    }
    const dir = path.join(process.cwd(), ".outbox");
    await fs.mkdir(dir, { recursive: true });
    const safe = msg.subject.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 50);
    const file = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, "-")}-${safe}.html`);
    const header = `<!-- to: ${[msg.to].flat().join(", ")} | subject: ${msg.subject}${msg.replyTo ? ` | reply-to: ${msg.replyTo}` : ""} -->\n`;
    await fs.writeFile(file, header + msg.html, "utf8");
    console.info(`[email] (dev outbox) "${msg.subject}" → ${[msg.to].flat().join(", ")}  ${path.relative(process.cwd(), file)}`);
    return { ok: true, id: "outbox" };
  }
  try {
    resend ??= new Resend(env.resendApiKey);
    const { data, error } = await resend.emails.send({
      from: env.emailFrom,
      to: msg.to,
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
      ...(msg.replyTo ? { replyTo: msg.replyTo } : {}),
    });
    if (error) {
      console.error("[email] Resend error", error);
      return { ok: false, error: error.message };
    }
    return { ok: true, id: data?.id };
  } catch (err) {
    console.error("[email] failed", err);
    return { ok: false, error: err instanceof Error ? err.message : "Email failed" };
  }
}
