import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { neonAuth } from "@/lib/neon-auth";
import { createAdminClient } from "@/lib/supabase/admin";

export type AppUser = { id: string; email: string; name: string | null };

export const getUser = cache(async (): Promise<AppUser | null> => {
  // Reading cookies marks the page as per-visitor (never pre-built as "signed out").
  await cookies();
  try {
    const { data } = await neonAuth.getSession();
    const u = data?.user;
    if (!u?.id || !u.email) return null;
    return { id: u.id, email: u.email, name: u.name || null };
  } catch (e) {
    unstable_rethrow(e);
    console.warn("[auth] session lookup failed", e);
    return null;
  }
});

/** Our own profile row (display name + role). Created on first use. */
export const getProfile = cache(async () => {
  const user = await getUser();
  if (!user) return null;
  const db = createAdminClient();
  const { data } = await db.from("profiles").select("id, email, display_name, role, created_at").eq("id", user.id).maybeSingle();
  if (data) {
    if (data.email !== user.email) await db.from("profiles").update({ email: user.email }).eq("id", user.id);
    return { ...data, email: user.email };
  }
  const display = (user.name?.trim() || user.email.split("@")[0]).slice(0, 60);
  const { data: created, error } = await db
    .from("profiles")
    .upsert({ id: user.id, email: user.email, display_name: display }, { onConflict: "id" })
    .select("id, email, display_name, role, created_at")
    .single();
  if (error) console.warn("[auth] could not create profile", error.message);
  return created ?? null;
});

export async function requireUser(next = "/library") {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  await getProfile(); // make sure the profile row exists before orders/downloads reference it
  return user;
}

/**
 * Admin gate for pages. Signed-out visitors and signed-in non-admins both go to
 * the sign-in page; non-admins see a note that their account isn't an admin.
 * The role is checked here, on the server, on every request.
 */
export async function requireAdmin() {
  const user = await getUser();
  if (!user) redirect("/login?next=/admin");
  const profile = await getProfile();
  if (profile?.role !== "admin") redirect("/login?next=/admin&notice=not-admin");
  return { user, profile };
}

/** Same check for server actions: throws instead of rendering a page. */
export async function assertAdmin() {
  const user = await getUser();
  const profile = user ? await getProfile() : null;
  if (!user || profile?.role !== "admin") throw new Error("Not authorized");
  return { user, profile };
}
