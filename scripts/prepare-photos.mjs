// Converts the original product photos in `photos/<folder>` into web-ready
// WebP files at `public/products/<slug>/<nn>.webp` (1200px wide, quality 82).
// Files are numbered by their name-sorted position inside the folder (01, 02, …),
// which is what `image` indexes in `src/data/catalog.ts` refer to.
//
// Usage: npm run prepare-photos
import { readdir, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const SRC = path.join(ROOT, "photos");
const OUT = path.join(ROOT, "public", "products");

/** folder name in photos/ → product slug (+ optional list of 1-based files to skip) */
const FOLDERS = [
  { folder: "موديل", slug: "hooded-bomber-track-set" },
  { folder: "موديل2", slug: "satin-panel-hoodie-set" },
  { folder: "موديل 3", slug: "embroidered-zip-hoodie-set" },
  { folder: "موديل 4", slug: "leopard-print-hoodie-set" },
  { folder: "موديل 5", slug: "draped-off-shoulder-midi-dress" },
  { folder: "موديل 6", slug: "chunky-rib-turtleneck" },
  { folder: "موديل 7", slug: "three-piece-active-set" },
  { folder: "موديل 8", slug: "fleece-frog-button-track-set" },
  // #6, #7 and #9 are near-duplicates of #4, #3 and #8.
  { folder: "موديل 9", slug: "wide-leg-jeans", skip: [6, 7, 9] },
];

const IMG = /\.(jpe?g|png|webp)$/i;

async function main() {
  for (const { folder, slug, skip = [] } of FOLDERS) {
    const dir = path.join(SRC, folder);
    const files = (await readdir(dir)).filter((f) => IMG.test(f)).sort();
    const outDir = path.join(OUT, slug);
    await rm(outDir, { recursive: true, force: true });
    await mkdir(outDir, { recursive: true });
    let n = 0;
    for (const [i, file] of files.entries()) {
      if (skip.includes(i + 1)) continue;
      n += 1;
      const name = `${String(n).padStart(2, "0")}.webp`;
      await sharp(path.join(dir, file))
        .rotate()
        .resize({ width: 1200, withoutEnlargement: true })
        .webp({ quality: 82 })
        .toFile(path.join(outDir, name));
    }
    console.log(`${slug}: ${n} images`);
  }

  // Brand assets
  const logo = path.join(SRC, "logo.jpeg");
  const brandDir = path.join(ROOT, "public", "brand");
  await mkdir(brandDir, { recursive: true });
  await sharp(logo).resize(256, 256).webp({ quality: 88 }).toFile(path.join(brandDir, "logo.webp"));
  await sharp(logo).resize(512, 512).png().toFile(path.join(ROOT, "src", "app", "icon.png"));
  await sharp(logo).resize(180, 180).png().toFile(path.join(ROOT, "src", "app", "apple-icon.png"));
  console.log("brand: logo.webp, icon.png, apple-icon.png");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
