import { z } from "zod";

/* Zod schemas for every admin write + the backup file format. */

const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

const reqText = (max: number) => z.string().trim().min(1).max(max);

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug")
  .max(120);

const hexSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/);

/** Storage URL, or a local /public path for seed images. */
const imageUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => /^https:\/\//.test(v) || /^\/[a-zA-Z0-9/_.-]+$/.test(v), "image url");

export const colorSchema = z.object({
  name_ar: reqText(40),
  name_en: optText(40),
  hex: hexSchema,
  in_stock: z.boolean(),
  image_index: z.number().int().min(0).max(49).nullish().transform((v) => (v ?? null)),
});

export const sizeSchema = z.object({
  label_ar: reqText(20),
  label_en: optText(20),
  detail_ar: optText(60),
  detail_en: optText(60),
  price_usd: z.number().min(0).max(1_000_000).nullish().transform((v) => (v ?? null)),
  in_stock: z.boolean(),
});

const specEntry = z.object({ ar: z.string().trim().max(200), en: optText(200) });

export const specsSchema = z
  .object({
    fabric: specEntry.optional(),
    fit: specEntry.optional(),
    season: specEntry.optional(),
    care: specEntry.optional(),
    origin: specEntry.optional(),
  })
  .transform((s) => Object.fromEntries(Object.entries(s).filter(([, v]) => v && v.ar)) as typeof s);

export const sizeGuideSchema = z.object({
  columns_ar: z.array(z.string().trim().max(40)).min(1).max(8),
  columns_en: z.array(z.string().trim().max(40)).max(8).nullish().transform((v) => (v && v.some(Boolean) ? v : null)),
  rows: z.array(z.object({ label: z.string().trim().min(1).max(20), values: z.array(z.string().trim().max(40)).max(8) })).max(20),
  note_ar: optText(300),
  note_en: optText(300),
});

const price = z.number().min(0).max(1_000_000_000);

export const productInputSchema = z
  .object({
    id: z.string().uuid().nullish(),
    category_id: z.string().uuid().nullish().transform((v) => v ?? null),
    sku: z
      .string()
      .trim()
      .toUpperCase()
      .max(40)
      .regex(/^[A-Z0-9-]*$/)
      .nullish()
      .transform((v) => (v ? v : null)),
    name_ar: reqText(120),
    name_en: optText(120),
    slug: slugSchema,
    subtitle_ar: optText(200),
    subtitle_en: optText(200),
    description_ar: optText(3000),
    description_en: optText(3000),
    base_price: price,
    compare_at_price: price.nullish().transform((v) => (v ? v : null)),
    images: z.array(imageUrl).max(30),
    colors: z.array(colorSchema).max(30),
    sizes: z.array(sizeSchema).max(20),
    specs: specsSchema,
    size_guide: sizeGuideSchema.nullish().transform((v) => v ?? null),
    in_stock: z.boolean(),
    is_featured: z.boolean(),
    is_active: z.boolean(),
    sort_order: z.number().int().min(-100000).max(100000),
  })
  .superRefine((p, ctx) => {
    const names = p.colors.map((c) => c.name_ar);
    if (new Set(names).size !== names.length) ctx.addIssue({ code: "custom", path: ["colors"], message: "duplicate_color" });
    const labels = p.sizes.map((s) => s.label_ar);
    if (new Set(labels).size !== labels.length) ctx.addIssue({ code: "custom", path: ["sizes"], message: "duplicate_size" });
    p.colors.forEach((c, i) => {
      if (c.image_index != null && c.image_index >= p.images.length)
        ctx.addIssue({ code: "custom", path: ["colors", i, "image_index"], message: "image_index" });
    });
  });

export type ProductInput = z.input<typeof productInputSchema>;
export type ProductRow = z.output<typeof productInputSchema>;

export const categoryInputSchema = z.object({
  id: z.string().uuid().nullish(),
  name_ar: reqText(60),
  name_en: optText(60),
  slug: slugSchema,
  image_url: imageUrl.nullish().transform((v) => v ?? null),
  default_size_guide: sizeGuideSchema.nullish().transform((v) => v ?? null),
  sort_order: z.number().int().min(-100000).max(100000),
  is_active: z.boolean(),
});

export type CategoryInput = z.input<typeof categoryInputSchema>;

const currency = z.enum(["USD", "SYP", "TRY"]);

export const settingsInputSchema = z
  .object({
    store_name_ar: reqText(60),
    store_name_en: optText(60),
    tagline_ar: z.string().trim().max(80),
    tagline_en: optText(80),
    announcement_ar: optText(160),
    announcement_en: optText(160),
    hero_badge_ar: optText(80),
    hero_badge_en: optText(80),
    hero_title_ar: z.string().trim().max(120),
    hero_title_en: optText(120),
    logo_url: imageUrl,
    hero_image_url: imageUrl.nullish().transform((v) => v ?? null),
    whatsapp_number: z
      .string()
      .trim()
      .transform((v) => v.replace(/[\s+()-]/g, "").replace(/^00/, ""))
      .pipe(z.string().regex(/^([0-9]{8,15})?$/, "whatsapp"))
      .transform((v) => (v ? v : null)),
    primary_currency: currency,
    secondary_currency: currency.nullish().transform((v) => v ?? null),
    enable_dual_currency: z.boolean(),
    exchange_rate: z.number().positive().max(10_000_000),
    default_currency: currency,
    instagram_url: z.string().trim().url().max(200).or(z.literal("")).nullish().transform((v) => (v ? v : null)),
    facebook_url: z.string().trim().url().max(200).or(z.literal("")).nullish().transform((v) => (v ? v : null)),
  })
  .superRefine((s, ctx) => {
    if (s.enable_dual_currency) {
      if (!s.secondary_currency || s.secondary_currency === s.primary_currency)
        ctx.addIssue({ code: "custom", path: ["secondary_currency"], message: "secondary_currency" });
    }
    const allowed = [s.primary_currency, ...(s.enable_dual_currency && s.secondary_currency ? [s.secondary_currency] : [])];
    if (!allowed.includes(s.default_currency)) ctx.addIssue({ code: "custom", path: ["default_currency"], message: "default_currency" });
  });

export type SettingsInput = z.input<typeof settingsInputSchema>;

export const ORDER_STATUSES = ["pending", "confirmed", "shipped", "arrived", "delivered", "cancelled"] as const;
export const orderStatusSchema = z.enum(ORDER_STATUSES);

/* ---------------- Backup file (v1) ---------------- */

const uuid = z.string().uuid();
const ts = z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/));
const num = z.union([z.number(), z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number)]);

const backupCategory = z.object({
  id: uuid,
  name_ar: reqText(60),
  name_en: z.string().max(60).nullable().optional(),
  slug: slugSchema,
  image_url: z.string().max(500).nullable().optional(),
  default_size_guide: sizeGuideSchema.nullable().optional(),
  sort_order: z.number().int().optional(),
  is_active: z.boolean().optional(),
  created_at: ts.optional(),
});

const backupProduct = z.object({
  id: uuid,
  category_id: uuid.nullable().optional(),
  sku: z.string().max(40).nullable().optional(),
  name_ar: reqText(120),
  name_en: z.string().max(120).nullable().optional(),
  slug: slugSchema,
  subtitle_ar: z.string().max(200).nullable().optional(),
  subtitle_en: z.string().max(200).nullable().optional(),
  description_ar: z.string().max(3000).nullable().optional(),
  description_en: z.string().max(3000).nullable().optional(),
  base_price: num.pipe(z.number().min(0)),
  compare_at_price: num.pipe(z.number().min(0)).nullable().optional(),
  images: z.array(z.string().max(500)).max(30),
  colors: z.array(colorSchema).max(30),
  sizes: z.array(sizeSchema).max(20),
  specs: z.record(z.string(), specEntry),
  size_guide: sizeGuideSchema.nullable().optional(),
  in_stock: z.boolean().optional(),
  is_featured: z.boolean().optional(),
  is_active: z.boolean().optional(),
  sort_order: z.number().int().optional(),
  created_at: ts.optional(),
});

const backupSettings = z
  .object({
    store_name_ar: reqText(60),
    primary_currency: currency,
    secondary_currency: currency.nullable().optional(),
    default_currency: currency,
    exchange_rate: num.pipe(z.number().positive()),
    whatsapp_number: z.string().regex(/^[0-9]{8,15}$/).nullable().optional(),
  })
  .passthrough();

const backupOrder = z.object({
  id: uuid,
  invoice_code: z.string().regex(/^IST-\d{4,10}$/),
  edit_token: uuid,
  customer_name: z.string().max(80),
  city: z.string().max(60),
  address: z.string().max(200),
  notes: z.string().max(300).nullable().optional(),
  locale: z.enum(["ar", "en"]).optional(),
  items: z.array(z.record(z.string(), z.unknown())).min(1).max(60),
  primary_currency: z.string().max(3),
  display_currency: z.string().max(3),
  exchange_rate_snapshot: num,
  total_base: num,
  total_secondary: num.nullable().optional(),
  status: orderStatusSchema,
  customer_edited_at: ts.nullable().optional(),
  created_at: ts.optional(),
});

export const backupSchema = z.object({
  format: z.literal("istanbul-moda-backup"),
  version: z.literal(1),
  exported_at: z.string(),
  categories: z.array(backupCategory).max(500),
  products: z.array(backupProduct).max(20000),
  store_settings: backupSettings.nullable().optional(),
  orders: z.array(backupOrder).max(100000).optional(),
});

export type BackupFile = z.infer<typeof backupSchema>;
