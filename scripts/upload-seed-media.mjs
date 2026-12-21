/**
 * Uploads processed seed images (public/products/<slug>/*.webp + public/brand/logo.webp)
 * to the Supabase `store-media` bucket and points products.images / store_settings.logo_url
 * at the public Storage URLs.
 *
 *   SUPABASE_SERVICE_ROLE_KEY=... npm run upload-media
 *
 * Needs NEXT_PUBLIC_SUPABASE_URL (from .env.local) and the SERVICE ROLE key (never commit it,
 * never expose it to the browser). Safe to re-run: files are upserted, rows only rewritten
 * where they still use local /products/ paths.
 */
import { readdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
process.loadEnvFile?.(join(root, ".env.local"));

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.");
  process.exit(1);
}

const sb = createClient(url, serviceKey, { auth: { persistSession: false } });
const BUCKET = "store-media";
const publicUrl = (path) => sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

async function upload(localFile, path) {
  const body = await readFile(localFile);
  const { error } = await sb.storage.from(BUCKET).upload(path, body, { contentType: "image/webp", upsert: true, cacheControl: "31536000" });
  if (error) throw new Error(`${path}: ${error.message}`);
}

const productsDir = join(root, "public", "products");
let count = 0;
for (const slug of await readdir(productsDir)) {
  for (const file of (await readdir(join(productsDir, slug))).filter((f) => f.endsWith(".webp"))) {
    await upload(join(productsDir, slug, file), `products/${slug}/${file}`);
    count++;
  }
}
const logo = join(root, "public", "brand", "logo.webp");
if (existsSync(logo)) await upload(logo, "brand/logo.webp");
console.log(`Uploaded ${count} product images${existsSync(logo) ? " + logo" : ""}.`);

// Point rows at Storage URLs
const { data: products, error } = await sb.from("products").select("id, images");
if (error) throw error;
for (const p of products) {
  if (!p.images.some((src) => src.startsWith("/products/"))) continue;
  const images = p.images.map((src) => (src.startsWith("/products/") ? publicUrl(src.slice(1)) : src));
  const { error: e } = await sb.from("products").update({ images }).eq("id", p.id);
  if (e) throw e;
}
const { error: se } = await sb
  .from("store_settings")
  .update({ logo_url: publicUrl("brand/logo.webp") })
  .eq("id", 1)
  .eq("logo_url", "/brand/logo.webp");
if (se) throw se;
console.log("Product rows now use Storage URLs. Hero image still uses its local path (edit in /admin/settings later).");
