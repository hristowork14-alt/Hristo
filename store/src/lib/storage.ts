/** Public URL of a cover image (Neon Object Storage, public bucket, covers/ folder). */
export function coverUrl(path: string | null | undefined) {
  if (!path) return null;
  const base = process.env.NEXT_PUBLIC_STORAGE_URL;
  if (!base) return null;
  return `${base.replace(/\/$/, "")}/public/covers/${path.split("/").map(encodeURIComponent).join("/")}`;
}
