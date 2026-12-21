import type { ProductColor, ProductSize, ProductSpecs, SizeGuide, SpecKey } from "@/types/store";

/*
 * Maps the bilingual fields of a product/category to flat translation keys and back.
 * Only fields whose Arabic value is filled and whose English value is EMPTY are
 * collected (unless `force`), so translating never overwrites manual English copy.
 * Shared by the editor (client) and the bulk route (server).
 */

export interface TranslatableProduct {
  name_ar: string;
  name_en?: string | null;
  subtitle_ar?: string | null;
  subtitle_en?: string | null;
  description_ar?: string | null;
  description_en?: string | null;
  colors: ProductColor[];
  sizes: ProductSize[];
  specs: ProductSpecs;
  size_guide?: SizeGuide | null;
}

const empty = (v: string | null | undefined) => !v || !v.trim();
const filled = (v: string | null | undefined): v is string => !!v && !!v.trim();

export function collectProductTexts(p: TranslatableProduct, force = false): Record<string, string> {
  const out: Record<string, string> = {};
  const want = (ar: string | null | undefined, en: string | null | undefined) => filled(ar) && (force || empty(en));
  if (want(p.name_ar, p.name_en)) out.name = p.name_ar;
  if (want(p.subtitle_ar, p.subtitle_en)) out.subtitle = p.subtitle_ar!;
  if (want(p.description_ar, p.description_en)) out.description = p.description_ar!;
  p.colors.forEach((c, i) => {
    if (want(c.name_ar, c.name_en)) out[`color.${i}`] = c.name_ar;
  });
  p.sizes.forEach((s, i) => {
    if (want(s.label_ar, s.label_en)) out[`size.${i}`] = s.label_ar;
    if (want(s.detail_ar, s.detail_en)) out[`sizeDetail.${i}`] = s.detail_ar!;
  });
  for (const [k, v] of Object.entries(p.specs ?? {})) {
    if (v && want(v.ar, v.en)) out[`spec.${k}`] = v.ar;
  }
  if (p.size_guide) {
    const g = p.size_guide;
    if (force || !g.columns_en?.length || g.columns_en.every(empty)) {
      g.columns_ar.forEach((c, i) => {
        if (filled(c)) out[`guideCol.${i}`] = c;
      });
    }
    if (want(g.note_ar, g.note_en)) out.guideNote = g.note_ar!;
  }
  return out;
}

export function applyProductTexts<T extends TranslatableProduct>(p: T, en: Record<string, string>): T {
  const v = (k: string) => (en[k]?.trim() ? en[k].trim() : undefined);
  const next: T = {
    ...p,
    name_en: v("name") ?? p.name_en,
    subtitle_en: v("subtitle") ?? p.subtitle_en,
    description_en: v("description") ?? p.description_en,
    colors: p.colors.map((c, i) => ({ ...c, name_en: v(`color.${i}`) ?? c.name_en })),
    sizes: p.sizes.map((s, i) => ({ ...s, label_en: v(`size.${i}`) ?? s.label_en, detail_en: v(`sizeDetail.${i}`) ?? s.detail_en })),
    specs: Object.fromEntries(
      Object.entries(p.specs ?? {}).map(([k, s]) => [k, s ? { ...s, en: v(`spec.${k}`) ?? s.en } : s]),
    ) as Partial<Record<SpecKey, { ar: string; en?: string | null }>>,
  };
  if (p.size_guide) {
    const g = p.size_guide;
    const cols = g.columns_ar.map((c, i) => v(`guideCol.${i}`) ?? g.columns_en?.[i] ?? "");
    next.size_guide = {
      ...g,
      columns_en: cols.some(filled) ? cols : g.columns_en ?? null,
      note_en: v("guideNote") ?? g.note_en ?? null,
    };
  }
  return next;
}

export interface TranslatableCategory {
  name_ar: string;
  name_en?: string | null;
  default_size_guide?: SizeGuide | null;
}

export function collectCategoryTexts(c: TranslatableCategory, force = false): Record<string, string> {
  const fake: TranslatableProduct = { name_ar: c.name_ar, name_en: c.name_en, colors: [], sizes: [], specs: {}, size_guide: c.default_size_guide };
  return collectProductTexts(fake, force);
}

export function applyCategoryTexts<T extends TranslatableCategory>(c: T, en: Record<string, string>): T {
  const fake = applyProductTexts(
    { name_ar: c.name_ar, name_en: c.name_en, colors: [], sizes: [], specs: {}, size_guide: c.default_size_guide },
    en,
  );
  return { ...c, name_en: fake.name_en, default_size_guide: fake.size_guide ?? c.default_size_guide };
}
