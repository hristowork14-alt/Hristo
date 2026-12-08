/** Public URL of a cover image in the public `covers` bucket. */
export function coverUrl(path: string | null | undefined) {
  if (!path) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return null;
  return `${base}/storage/v1/object/public/covers/${path.split("/").map(encodeURIComponent).join("/")}`;
}
