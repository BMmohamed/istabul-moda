import { z } from "zod";
import type { Category, ProductColor, ProductSpecs, SpecKey } from "@/types/store";

/*
 * AI-assisted product import. The admin copies a FIXED prompt, sends it to any AI together
 * with the product photos + a one-line note, and pastes the JSON the AI returns. We validate
 * it, never trust it blindly, and only fill the editor form (nothing is saved until the admin
 * presses Save). Prices are never imported.
 */

const SPEC_KEYS: SpecKey[] = ["fabric", "fit", "season", "care", "origin"];

/** Standard letter sizes used by the store (same as the editor's S–XL preset). */
const LETTER_DETAILS: Record<string, [string, string]> = {
  S: ["45-55 كغ", "45-55 kg"],
  M: ["55-65 كغ", "55-65 kg"],
  L: ["65-75 كغ", "65-75 kg"],
  XL: ["75-85 كغ", "75-85 kg"],
};

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => v || null);

const specEntry = z.object({ ar: text(200), en: text(200) }).nullish();

const importSchema = z.object({
  name_ar: text(120),
  name_en: text(120),
  subtitle_ar: text(200),
  subtitle_en: text(200),
  description_ar: text(3000),
  description_en: text(3000),
  category: text(80),
  colors: z
    .array(
      z.object({
        name_ar: text(40),
        name_en: text(40),
        hex: text(20),
        image_file: text(260),
      }),
    )
    .max(30)
    .nullish(),
  sizes: z
    .array(
      z.union([
        z.string().trim().min(1).max(20),
        z.object({ label: z.string().trim().min(1).max(20), detail_ar: text(60), detail_en: text(60) }),
      ]),
    )
    .max(20)
    .nullish(),
  specs: z.object({ fabric: specEntry, fit: specEntry, season: specEntry, care: specEntry, origin: specEntry }).nullish(),
});

export interface ImportedFields {
  name_ar: string | null;
  name_en: string | null;
  subtitle_ar: string | null;
  subtitle_en: string | null;
  description_ar: string | null;
  description_en: string | null;
  category_id: string | null;
  colors: (ProductColor & { image_file: string | null })[];
  sizes: { label_ar: string; label_en: string; detail_ar: string | null; detail_en: string | null }[];
  specs: ProductSpecs;
}

export type ImportResult = { ok: true; data: ImportedFields; warnings: string[] } | { ok: false; reason: "empty" | "json" | "shape" };

/** Normalised key used to match a filename from the AI with an uploaded file (case, path and extension ignored). */
export function fileKey(name: string): string {
  const base = name.trim().split(/[\\/]/).pop() ?? "";
  return base.replace(/\.[a-z0-9]{2,5}$/i, "").toLowerCase();
}

/** Accepts raw JSON or a reply wrapped in ```json fences / extra prose. */
function extractJson(raw: string): unknown {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("no json");
  return JSON.parse(raw.slice(start, end + 1));
}

export function parseProductImport(raw: string, categories: Pick<Category, "id" | "slug" | "name_ar" | "name_en">[]): ImportResult {
  if (!raw.trim()) return { ok: false, reason: "empty" };
  let json: unknown;
  try {
    json = extractJson(raw);
  } catch {
    return { ok: false, reason: "json" };
  }
  const parsed = importSchema.safeParse(json);
  if (!parsed.success) return { ok: false, reason: "shape" };
  const p = parsed.data;
  const warnings: string[] = [];

  const catKey = p.category?.toLowerCase() ?? "";
  const category = catKey
    ? categories.find((c) => c.slug.toLowerCase() === catKey || c.name_ar === p.category || c.name_en?.toLowerCase() === catKey)
    : undefined;
  if (catKey && !category) warnings.push(`category:${p.category}`);

  const seenColors = new Set<string>();
  const colors: ImportedFields["colors"] = [];
  for (const c of p.colors ?? []) {
    const name = c.name_ar ?? c.name_en;
    if (!name || seenColors.has(name)) continue;
    seenColors.add(name);
    const hexOk = !!c.hex && /^#[0-9a-fA-F]{6}$/.test(c.hex);
    if (!hexOk) warnings.push(`hex:${name}`);
    colors.push({
      name_ar: name,
      name_en: c.name_en,
      hex: hexOk ? c.hex! : "#9ca3af",
      in_stock: true,
      image_index: null,
      image_file: c.image_file,
    });
  }

  const seenSizes = new Set<string>();
  const sizes: ImportedFields["sizes"] = [];
  for (const s of p.sizes ?? []) {
    const obj = typeof s === "string" ? { label: s, detail_ar: null, detail_en: null } : s;
    const label = obj.label.toUpperCase().replace(/\s+/g, "");
    if (seenSizes.has(label)) continue;
    seenSizes.add(label);
    const std = LETTER_DETAILS[label];
    sizes.push({
      label_ar: label,
      label_en: label,
      detail_ar: obj.detail_ar ?? std?.[0] ?? null,
      detail_en: obj.detail_en ?? std?.[1] ?? null,
    });
  }

  const specs: ProductSpecs = {};
  for (const k of SPEC_KEYS) {
    const e = p.specs?.[k];
    if (e?.ar) specs[k] = { ar: e.ar, en: e.en };
  }

  return {
    ok: true,
    warnings,
    data: {
      name_ar: p.name_ar,
      name_en: p.name_en,
      subtitle_ar: p.subtitle_ar,
      subtitle_en: p.subtitle_en,
      description_ar: p.description_ar,
      description_en: p.description_en,
      category_id: category?.id ?? null,
      colors,
      sizes,
      specs,
    },
  };
}

/** The fixed prompt. Categories are injected so it never goes stale; the admin appends a one-line note below it. */
export function buildImportPrompt(categories: Pick<Category, "slug" | "name_ar">[]): string {
  const cats = categories.length ? categories.map((c) => `${c.slug} (${c.name_ar})`).join(" | ") : "null";
  return `أنت مساعد لمتجر أزياء نسائية تركية اسمه «إسطنبول موضة». سأرفق لك صور منتج واحد وتحت هذا النص سطراً قصيراً من الموظف يصف المنتج (النوع، الفئة، المقاسات المتوفرة).

مهمتك: أعد كائن JSON واحداً فقط، بدون أي شرح وبدون علامات markdown، بالشكل التالي بالضبط:

{
  "name_ar": "اسم المنتج بالعربية (قصير وجذاب)",
  "name_en": "Product name in English",
  "subtitle_ar": "سطر وصف قصير بالعربية أو null",
  "subtitle_en": "Short line in English or null",
  "description_ar": "وصف تسويقي من 2 إلى 4 جمل بالعربية، بصيغة المؤنث للزبونة",
  "description_en": "Marketing description in English or null",
  "category": "واحدة من: ${cats} أو null",
  "colors": [
    { "name_ar": "اسم اللون", "name_en": "Color name", "hex": "#RRGGBB", "image_file": "اسم ملف الصورة التي يظهر فيها هذا اللون أو null" }
  ],
  "sizes": ["M", "L", "XL"],
  "specs": {
    "fabric": { "ar": "الخامة", "en": "Fabric" },
    "fit": null, "season": null, "care": null, "origin": null
  }
}

القواعد:
- استخرج الألوان من الصور فعلياً: لكل لون يظهر في الصور عنصر واحد، وhex قريب من اللون الحقيقي للقماش (لا تخترع ألواناً غير ظاهرة).
- image_file هو اسم الملف كما هو (مثل IMG_2041.jpg) للصورة التي تُظهر هذا اللون بوضوح. إن لم تعرف أسماء الملفات اكتب null.
- sizes: خذها من سطر الموظف فقط، بحروف كبيرة (S, M, L, XL...). لا تضف مقاسات لم يذكرها.
- specs: اكتب فقط ما يظهر بوضوح أو ذكره الموظف (مثل الخامة)، وغير ذلك null. لا تخمّن بلد المنشأ ولا تعليمات الغسيل.
- لا تذكر أي سعر، ولا أسماء ماركات أجنبية.
- أي معلومة غير مؤكدة اكتب مكانها null بدل التخمين.

سطر الموظف:
`;
}
