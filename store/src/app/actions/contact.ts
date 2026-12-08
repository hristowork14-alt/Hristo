"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { sendEmail } from "@/lib/email";
import { contactEmail } from "@/lib/email/templates";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

export type ContactState = { ok?: boolean; error?: string };

const Schema = z.object({
  name: z.string().trim().min(1, "Please tell us your name.").max(120),
  email: z.email("Please enter a valid email address.").max(254),
  subject: z.string().trim().max(160).optional(),
  message: z.string().trim().min(10, "Please write a little more (10+ characters).").max(5000, "Please keep it under 5,000 characters."),
});

export async function sendContactAction(_prev: ContactState, form: FormData): Promise<ContactState> {
  // Honeypot: real people never fill this hidden field.
  if (String(form.get("company") ?? "").trim()) return { ok: true };
  const parsed = Schema.safeParse({ name: form.get("name"), email: String(form.get("email") ?? "").trim(), subject: form.get("subject") || undefined, message: form.get("message") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;
  const admin = createAdminClient();

  // Gentle rate limit: 3 messages per email address per 10 minutes.
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { count } = await admin.from("contact_messages").select("id", { count: "exact", head: true }).eq("email", v.email).gte("created_at", since);
  if ((count ?? 0) >= 3) return { error: "We’ve received your messages — please give us a little time to reply." };

  const { error } = await admin.from("contact_messages").insert({ name: v.name, email: v.email, subject: v.subject ?? null, message: v.message });
  if (error) return { error: "Your message couldn’t be sent. Please try again." };

  const mail = contactEmail({ name: v.name, email: v.email, subject: v.subject ?? "", message: v.message });
  const to = env.contactInbox || (process.env.NODE_ENV !== "production" ? "contact-inbox@localhost.test" : "");
  if (to) {
    try {
      await sendEmail({ to, subject: mail.subject, html: mail.html, text: mail.text, replyTo: v.email });
    } catch (e) {
      console.error("[contact] email failed (message is saved in the database)", e);
    }
  } else {
    console.warn("[contact] CONTACT_INBOX is not set — message saved to the database only.", (await headers()).get("host"));
  }
  return { ok: true };
}
