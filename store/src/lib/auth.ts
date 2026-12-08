import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
});

export const getProfile = cache(async () => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, email, display_name, role, created_at")
    .eq("id", user.id)
    .maybeSingle();
  return data;
});

export async function requireUser(next = "/library") {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** Admin gate for pages and server actions. Non-admins get a 404. */
export async function requireAdmin() {
  const user = await getUser();
  if (!user) redirect("/login?next=/admin");
  const profile = await getProfile();
  if (profile?.role !== "admin") notFound();
  return { user, profile };
}

/** Same check for server actions: throws instead of rendering a page. */
export async function assertAdmin() {
  const user = await getUser();
  const profile = user ? await getProfile() : null;
  if (!user || profile?.role !== "admin") throw new Error("Not authorized");
  return { user, profile };
}
