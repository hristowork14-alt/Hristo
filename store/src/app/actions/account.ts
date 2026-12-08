"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { getSubscription } from "@/lib/data/library";
import { env } from "@/lib/env";
import { getPaymentProvider } from "@/lib/payments";
import { createClient } from "@/lib/supabase/server";

export type NameState = { ok?: boolean; error?: string };

export async function updateNameAction(_prev: NameState, form: FormData): Promise<NameState> {
  const user = await requireUser("/account");
  const parsed = z.string().trim().min(1, "Please enter a name.").max(60, "Please use a shorter name.").safeParse(form.get("display_name"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ display_name: parsed.data }).eq("id", user.id);
  if (error) return { error: "Could not save your name." };
  revalidatePath("/account");
  return { ok: true };
}

/** Opens the payment provider's customer portal (manage card, cancel, resume). */
export async function manageMembershipAction() {
  const user = await requireUser("/account");
  const sub = await getSubscription(user.id);
  if (!sub?.provider_customer_id) redirect("/account?portal=unavailable");
  const h = await headers();
  const host = h.get("host") ?? "";
  const base = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ? `http://${host}` : env.siteUrl;
  const url = await getPaymentProvider().createPortalUrl(sub.provider_customer_id, `${base}/account`);
  redirect(url ?? "/account?portal=unavailable");
}
