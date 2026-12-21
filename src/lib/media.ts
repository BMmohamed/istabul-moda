/** Public URL of a file in the Supabase `store-media` bucket (e.g. "products/<slug>/01.webp"). */
export function mediaUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  if (!base) throw new Error("[istanbul-moda] NEXT_PUBLIC_SUPABASE_URL is not set");
  return `${base}/storage/v1/object/public/store-media/${path.replace(/^\/+/, "")}`;
}
