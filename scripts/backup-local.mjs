/**
 * Local backup: database JSON + incremental mirror of the `store-media` bucket.
 *
 *   npm run backup
 *
 * Needs NEXT_PUBLIC_SUPABASE_URL (.env.local) and SUPABASE_SERVICE_ROLE_KEY (never commit
 * it, never expose it to the browser). Writes into the git-ignored backups/ folder:
 *
 *   backups/db/istanbul-moda-backup-<stamp>.json   same format as /api/admin/backup/export
 *   backups/media/<bucket path>                    only new/changed files are downloaded
 *
 * The JSON can be restored from /admin/backup (Zod-validated, upsert-only).
 */
import { mkdir, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
try {
  process.loadEnvFile?.(join(root, ".env.local"));
} catch {
  // no .env.local — rely on the environment
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("✗ Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (e.g. in .env.local) first.");
  process.exit(1);
}

const sb = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const BUCKET = "store-media";
const outDir = join(root, "backups");
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");

async function fetchAll(table, order = "id") {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from(table).select("*").order(order).range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) break;
  }
  return rows;
}

const omit = (row, keys) => Object.fromEntries(Object.entries(row).filter(([k]) => !keys.includes(k)));

// ---------------------------------------------------------------- database
const [categories, products, settings, orders] = await Promise.all([
  fetchAll("categories"),
  fetchAll("products"),
  fetchAll("store_settings"),
  fetchAll("orders"),
]);

const backup = {
  format: "istanbul-moda-backup",
  version: 1,
  exported_at: new Date().toISOString(),
  categories,
  products: products.map((p) => omit(p, ["search_text", "updated_at"])),
  store_settings: settings[0] ? omit(settings[0], ["id", "updated_at"]) : null,
  orders: orders.map((o) => omit(o, ["updated_at"])),
};

await mkdir(join(outDir, "db"), { recursive: true });
const dbFile = join(outDir, "db", `istanbul-moda-backup-${stamp}.json`);
await writeFile(dbFile, JSON.stringify(backup, null, 2));
console.log(`✓ Database: ${categories.length} categories, ${products.length} products, ${orders.length} orders → ${dbFile}`);

// ---------------------------------------------------------------- media (incremental)
async function listFolder(prefix) {
  const files = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await sb.storage.from(BUCKET).list(prefix, { limit: 100, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw new Error(`list ${prefix || "/"}: ${error.message}`);
    for (const item of data) {
      const path = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id === null) files.push(...(await listFolder(path))); // folder
      else files.push({ path, size: item.metadata?.size ?? null });
    }
    if (data.length < 100) break;
  }
  return files;
}

const files = await listFolder("");
let downloaded = 0;
let skipped = 0;
for (const f of files) {
  const local = join(outDir, "media", ...f.path.split("/"));
  try {
    const s = await stat(local);
    if (f.size == null || s.size === f.size) {
      skipped++;
      continue;
    }
  } catch {
    // not yet backed up
  }
  const { data, error } = await sb.storage.from(BUCKET).download(f.path);
  if (error) {
    console.warn(`  ! ${f.path}: ${error.message}`);
    continue;
  }
  await mkdir(dirname(local), { recursive: true });
  await writeFile(local, Buffer.from(await data.arrayBuffer()));
  downloaded++;
}
console.log(`✓ Media: ${downloaded} downloaded, ${skipped} unchanged (${files.length} files in ${BUCKET}) → ${join(outDir, "media")}`);
