"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { env } from "@/lib/env";
import { neonAuth } from "@/lib/neon-auth";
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

type AuthErr = { message?: string; code?: string; status?: number } | null | undefined;

function friendly(err: AuthErr) {
  const message = `${err?.code ?? ""} ${err?.message ?? ""}`;
  if (/invalid[_ ]email[_ ]or[_ ]password|invalid login credentials|credential account not found/i.test(message)) return "That email and password don't match. Please try again.";
  if (/email not confirmed/i.test(message)) return "Please confirm your email first — check your inbox for our link.";
  if (/already registered|already exists|user_already_exists/i.test(message)) return "An account with this email already exists. Try signing in instead.";
  if (/invalid[_ ]token|token expired/i.test(message)) return "Your reset link has expired. Please request a new one.";
  if (/rate limit|too many/i.test(message) || err?.status === 429) return "Too many attempts. Please wait a minute and try again.";
  if (/weak|pwned|leaked|password[_ ]too[_ ]short/i.test(message)) return "That password is too easy to guess. Please choose a stronger one.";
  return "Something went wrong. Please try again.";
}

export async function signInAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const parsed = z.object({ email: Email, password: z.string().min(1, "Please enter your password.") }).safeParse({ email, password: form.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };
  const { error } = await neonAuth.signIn.email({ email: parsed.data.email, password: parsed.data.password });
  if (error) return { error: friendly(error), email };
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
  const { error } = await neonAuth.signUp.email({
    email: parsed.data.email,
    password: parsed.data.password,
    name: parsed.data.name || parsed.data.email.split("@")[0],
  });
  if (error) return { error: friendly(error), email };
  redirect(next);
}

export async function forgotPasswordAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const parsed = Email.safeParse(email);
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };
  const { error } = await neonAuth.requestPasswordReset({ email: parsed.data, redirectTo: `${await origin()}/reset-password` });
  if (error) console.warn("[auth] reset request", error.message);
  // Same answer whether or not the account exists (no account enumeration).
  return { message: "If an account exists for that email, a reset link is on its way. It expires in one hour.", email };
}

export async function resetPasswordAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const parsed = z
    .object({ password: Password, confirm: z.string(), token: z.string().min(1) })
    .refine((v) => v.password === v.confirm, { message: "The two passwords don't match." })
    .safeParse({ password: form.get("password"), confirm: form.get("confirm"), token: form.get("token") });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: issue.path[0] === "token" ? "Your reset link has expired. Please request a new one." : issue.message };
  }
  const { error } = await neonAuth.resetPassword({ newPassword: parsed.data.password, token: parsed.data.token });
  if (error) return { error: friendly(error) };
  redirect("/login?reset=done");
}
