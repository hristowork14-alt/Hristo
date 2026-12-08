"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/utils";

export type AuthState = { error?: string; message?: string; email?: string };

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  const local = host && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  return local ? `${proto}://${host}` : env.siteUrl;
}

const Email = z.email("Please enter a valid email address.").max(254);
const Password = z.string().min(8, "Use at least 8 characters.").max(72, "Use at most 72 characters.");

function friendly(message: string) {
  if (/invalid login credentials/i.test(message)) return "That email and password don't match. Please try again.";
  if (/email not confirmed/i.test(message)) return "Please confirm your email first — check your inbox for our link.";
  if (/already registered|already exists/i.test(message)) return "An account with this email already exists. Try signing in instead.";
  if (/rate limit|too many/i.test(message)) return "Too many attempts. Please wait a minute and try again.";
  if (/weak|pwned|leaked/i.test(message)) return "That password is too easy to guess. Please choose a stronger one.";
  return "Something went wrong. Please try again.";
}

export async function signInAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const parsed = z.object({ email: Email, password: z.string().min(1, "Please enter your password.") }).safeParse({ email, password: form.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: friendly(error.message), email };
  redirect(safeNext(String(form.get("next") ?? "")));
}

export async function signUpAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const parsed = z
    .object({
      name: z.string().trim().max(60, "Please use a shorter name.").optional(),
      email: Email,
      password: Password,
      terms: z.literal("on", { error: "Please accept the Terms and Privacy Policy." }),
    })
    .safeParse({ name: form.get("name") || undefined, email, password: form.get("password"), terms: form.get("terms") });
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };
  const next = safeNext(String(form.get("next") ?? ""));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: parsed.data.name ? { display_name: parsed.data.name, full_name: parsed.data.name } : undefined,
      emailRedirectTo: `${await origin()}/auth/confirm?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) return { error: friendly(error.message), email };
  if (!data.session) {
    return { message: `We've sent a confirmation link to ${parsed.data.email}. Open it to finish creating your account.`, email };
  }
  redirect(next);
}

export async function googleSignInAction(form: FormData) {
  const next = safeNext(String(form.get("next") ?? ""));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}`, queryParams: { prompt: "select_account" } },
  });
  if (error || !data.url) redirect(`/login?error=google&next=${encodeURIComponent(next)}`);
  redirect(data.url);
}

export async function forgotPasswordAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const parsed = Email.safeParse(email);
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data, { redirectTo: `${await origin()}/auth/confirm?next=/reset-password` });
  // Same answer whether or not the account exists (no account enumeration).
  return { message: "If an account exists for that email, a reset link is on its way. It expires in one hour.", email };
}

export async function resetPasswordAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const parsed = z
    .object({ password: Password, confirm: z.string() })
    .refine((v) => v.password === v.confirm, { message: "The two passwords don't match." })
    .safeParse({ password: form.get("password"), confirm: form.get("confirm") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return { error: "Your reset link has expired. Please request a new one." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: friendly(error.message) };
  redirect("/library?password=updated");
}
