"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ExternalLink, Languages, Plus, Save, Trash2, X } from "lucide-react";
import { deleteProduct, saveProduct } from "@/app/admin/actions";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { fileKey, type ImportedFields } from "@/lib/admin/product-import";
import { applyProductTexts, collectProductTexts } from "@/lib/admin/translation-keys";
import { requestTranslation, slugify } from "@/lib/admin/translate-client";
import { currencyLabel } from "@/lib/currency";
import type { ProductInput } from "@/lib/schemas/admin";
import type { Category, Product, ProductColor, ProductSize, ProductSpecs, SizeGuide, SpecKey } from "@/types/store";
import { ImagesManager } from "./ImageInputs";
import { ProductImport } from "./ProductImport";
import { DEFAULT_GUIDE, SizeGuideBuilder } from "./SizeGuideBuilder";
import {
  EnglishFields,
  Section,
  SelectField,
  TextArea,
  TextField,
  Toggle,
  btnDanger,
  btnIcon,
  btnOutline,
  btnPrimary,
  inputCls,
  useAdminT,
} from "./ui";

interface FormState {
  category_id: string;
  sku: string;
  name_ar: string;
  name_en: string;
  slug: string;
  subtitle_ar: string;
  subtitle_en: string;
  description_ar: string;
  description_en: string;
  base_price: string;
  compare_at_price: string;
  images: string[];
  colors: ProductColor[];
  sizes: (Omit<ProductSize, "price_usd"> & { price_usd: string })[];
  specs: ProductSpecs;
  size_guide: SizeGuide | null;
  in_stock: boolean;
  is_featured: boolean;
  is_active: boolean;
  sort_order: string;
}

const SPEC_KEYS: SpecKey[] = ["fabric", "fit", "season", "care", "origin"];

const LETTER_SIZES = [
  ["S", "45-55 كغ", "45-55 kg"],
  ["M", "55-65 كغ", "55-65 kg"],
  ["L", "65-75 كغ", "65-75 kg"],
  ["XL", "75-85 كغ", "75-85 kg"],
] as const;

function toForm(p: Product | null, defaultCategory: string): FormState {
  return {
    category_id: p?.category_id ?? defaultCategory,
    sku: p?.sku ?? "",
    name_ar: p?.name_ar ?? "",
    name_en: p?.name_en ?? "",
    slug: p?.slug ?? "",
    subtitle_ar: p?.subtitle_ar ?? "",
    subtitle_en: p?.subtitle_en ?? "",
    description_ar: p?.description_ar ?? "",
    description_en: p?.description_en ?? "",
    base_price: p ? String(p.base_price) : "",
    compare_at_price: p?.compare_at_price ? String(p.compare_at_price) : "",
    images: p?.images ?? [],
    colors: p?.colors ?? [],
    sizes: (p?.sizes ?? []).map((s) => ({ ...s, price_usd: s.price_usd == null ? "" : String(s.price_usd) })),
    specs: p?.specs ?? {},
    size_guide: p?.size_guide ?? null,
    in_stock: p?.in_stock ?? true,
    is_featured: p?.is_featured ?? false,
    is_active: p?.is_active ?? true,
    sort_order: String(p?.sort_order ?? 0),
  };
}

const numOrNull = (s: string) => (s.trim() === "" ? null : Number(s));

function toInput(f: FormState, id: string | null): ProductInput {
  return {
    id,
    category_id: f.category_id || null,
    sku: f.sku,
    name_ar: f.name_ar,
    name_en: f.name_en,
    slug: f.slug,
    subtitle_ar: f.subtitle_ar,
    subtitle_en: f.subtitle_en,
    description_ar: f.description_ar,
    description_en: f.description_en,
    base_price: Number(f.base_price || 0),
    compare_at_price: numOrNull(f.compare_at_price),
    images: f.images,
    colors: f.colors,
    sizes: f.sizes.map((s) => ({ ...s, price_usd: numOrNull(s.price_usd) })),
    specs: f.specs,
    size_guide: f.size_guide,
    in_stock: f.in_stock,
    is_featured: f.is_featured,
    is_active: f.is_active,
    sort_order: Number.parseInt(f.sort_order || "0", 10) || 0,
  };
}

export function ProductEditor({
  product,
  categories,
  translateAvailable,
}: {
  product: Product | null;
  categories: Category[];
  translateAvailable: boolean;
}) {
  const t = useAdminT();
  const { settings, locale, pick } = usePrefs();
  const toast = useToast();
  const router = useRouter();
  const [f, setF] = useState<FormState>(() => toForm(product, categories[0]?.id ?? ""));
  const [slugTouched, setSlugTouched] = useState(!!product);
  const [autoTranslate, setAutoTranslate] = useState(true);
  const [errors, setErrors] = useState<{ code: string; fields: string[] } | null>(null);
  const [translating, setTranslating] = useState(false);
  const [saving, startSave] = useTransition();

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));
  const cur = currencyLabel(settings.primary_currency, locale);
  const category = categories.find((c) => c.id === f.category_id);

  const fieldError = (path: string) => (errors?.fields.some((p) => p === path || p.startsWith(`${path}.`)) ? t.editor.errors.invalid : null);
  const errMessage = errors ? ((t.editor.errors as Record<string, string>)[errors.code] ?? t.editor.errors.invalid) : null;

  const syncSlug = (patch: Partial<FormState>) => {
    setF((s) => {
      const next = { ...s, ...patch };
      if (!slugTouched) next.slug = slugify(next.name_en, next.sku);
      return next;
    });
  };

  /** Fills EMPTY English fields only (never overwrites manual copy). */
  const translate = async (form: FormState): Promise<FormState | null> => {
    const input = toInput(form, null);
    const texts = collectProductTexts({
      ...input,
      colors: form.colors,
      sizes: form.sizes.map((s) => ({ ...s, price_usd: null })),
      size_guide: form.size_guide,
    });
    if (!Object.keys(texts).length) return form;
    const res = await requestTranslation(texts);
    if (!res.ok) {
      toast(res.code === "no_key" ? t.editor.translateUnavailable : t.editor.translateFailed);
      return null;
    }
    const applied = applyProductTexts(
      {
        name_ar: form.name_ar,
        name_en: form.name_en,
        subtitle_ar: form.subtitle_ar,
        subtitle_en: form.subtitle_en,
        description_ar: form.description_ar,
        description_en: form.description_en,
        colors: form.colors,
        sizes: form.sizes.map((s) => ({ ...s, price_usd: null })),
        specs: form.specs,
        size_guide: form.size_guide,
      },
      res.texts,
    );
    const next: FormState = {
      ...form,
      name_en: applied.name_en ?? "",
      subtitle_en: applied.subtitle_en ?? "",
      description_en: applied.description_en ?? "",
      colors: applied.colors,
      sizes: form.sizes.map((s, i) => ({ ...s, label_en: applied.sizes[i].label_en, detail_en: applied.sizes[i].detail_en })),
      specs: applied.specs,
      size_guide: applied.size_guide ?? null,
    };
    if (!slugTouched && !product) next.slug = slugify(next.name_en, next.sku);
    return next;
  };

  const onTranslate = async () => {
    setTranslating(true);
    const next = await translate(f);
    setTranslating(false);
    if (next) {
      setF(next);
      toast(t.editor.translated);
    }
  };

  const onSave = () =>
    startSave(async () => {
      setErrors(null);
      let form = f;
      if (autoTranslate && translateAvailable) {
        setTranslating(true);
        form = (await translate(f)) ?? f;
        setTranslating(false);
        setF(form);
      }
      const res = await saveProduct(toInput(form, product?.id ?? null));
      if (!res.ok) {
        setErrors({ code: res.code, fields: res.fields ?? [] });
        toast(t.common.error);
        return;
      }
      toast(product ? t.editor.saved : t.editor.created);
      if (!product) router.replace(`/admin/products/${res.id}`);
      else router.refresh();
    });

  const onDelete = () => {
    if (!product || !window.confirm(t.common.confirmDelete)) return;
    startSave(async () => {
      const res = await deleteProduct(product.id);
      if (res.ok) {
        toast(t.products.deleted);
        router.replace("/admin/products");
      } else toast(t.common.error);
    });
  };

  const setColor = (i: number, patch: Partial<ProductColor>) => set("colors", f.colors.map((c, k) => (k === i ? { ...c, ...patch } : c)));
  const setSize = (i: number, patch: Partial<FormState["sizes"][number]>) => set("sizes", f.sizes.map((s, k) => (k === i ? { ...s, ...patch } : s)));
  const preset = (kind: "letters" | "jeans" | "one") => {
    const rows =
      kind === "letters"
        ? LETTER_SIZES.map(([l, dar, den]) => ({ label_ar: l, label_en: l, detail_ar: dar, detail_en: den, price_usd: "", in_stock: true }))
        : kind === "jeans"
          ? ["28", "30", "32", "34", "36"].map((w) => ({ label_ar: w, label_en: w, detail_ar: null, detail_en: null, price_usd: "", in_stock: true }))
          : [{ label_ar: "مقاس حر", label_en: "One Size", detail_ar: null, detail_en: null, price_usd: "", in_stock: true }];
    set("sizes", rows);
  };

  /* AI import: colors are linked to photos by ORIGINAL file name, in any upload order. */
  const uploadedByName = useRef<Record<string, string>>({});
  const pendingColorFiles = useRef<Record<string, string>>({});

  const linkColor = (colorName: string, url: string) =>
    setF((s) => {
      const idx = s.images.indexOf(url);
      if (idx < 0) return s;
      return { ...s, colors: s.colors.map((c) => (c.name_ar === colorName ? { ...c, image_index: idx } : c)) };
    });

  const onImageUploaded = (originalName: string, url: string) => {
    const key = fileKey(originalName);
    uploadedByName.current[key] = url;
    for (const [colorName, wanted] of Object.entries(pendingColorFiles.current)) {
      if (wanted !== key) continue;
      delete pendingColorFiles.current[colorName];
      linkColor(colorName, url);
    }
  };

  const applyImport = (d: ImportedFields): string[] => {
    const notes: string[] = [];
    pendingColorFiles.current = {};
    const colors: ProductColor[] = d.colors.map(({ image_file, ...c }) => {
      if (!image_file) return c;
      const key = fileKey(image_file);
      const url = uploadedByName.current[key];
      const idx = url ? f.images.indexOf(url) : -1;
      if (idx >= 0) return { ...c, image_index: idx };
      pendingColorFiles.current[c.name_ar] = key;
      return c;
    });
    const waiting = colors.filter((c) => pendingColorFiles.current[c.name_ar]).map((c) => c.name_ar);
    if (waiting.length) notes.push(`${t.editor.import.pendingImages} ${waiting.join("، ")}`);
    setF((s) => {
      const next: FormState = {
        ...s,
        name_ar: d.name_ar ?? s.name_ar,
        name_en: d.name_en ?? s.name_en,
        subtitle_ar: d.subtitle_ar ?? s.subtitle_ar,
        subtitle_en: d.subtitle_en ?? s.subtitle_en,
        description_ar: d.description_ar ?? s.description_ar,
        description_en: d.description_en ?? s.description_en,
        category_id: d.category_id ?? s.category_id,
        colors: colors.length ? colors : s.colors,
        sizes: d.sizes.length ? d.sizes.map((z) => ({ ...z, price_usd: "", in_stock: true })) : s.sizes,
        specs: Object.keys(d.specs).length ? d.specs : s.specs,
      };
      if (!slugTouched) next.slug = slugify(next.name_en, next.sku);
      return next;
    });
    return notes;
  };

  const busy = saving || translating;

  return (
    <div className="space-y-5 pb-28">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Link href="/admin/products" className={btnIcon} aria-label={t.nav.products}>
            <ArrowRight className="size-4 ltr:rotate-180" />
          </Link>
          <h1 className="truncate text-2xl font-bold">{product ? pick(product.name_ar, product.name_en) : t.editor.newTitle}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {product?.is_active && (
            <a href={`/product/${product.slug}`} target="_blank" rel="noreferrer" className={btnOutline}>
              <ExternalLink className="size-4" />
              {t.editor.preview}
            </a>
          )}
          <button type="button" onClick={onTranslate} disabled={busy || !translateAvailable} title={translateAvailable ? undefined : t.editor.translateUnavailable} className={btnOutline}>
            <Languages className="size-4" />
            {translating ? t.editor.translating : t.editor.translate}
          </button>
        </div>
      </div>

      {errMessage && (
        <p role="alert" className="border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
          {errMessage}
        </p>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {!product && <ProductImport categories={categories} onApply={applyImport} />}
          {/* Prices change often at the start, so this section sits at the top. */}
          <Section title={t.editor.pricing}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                label={`${t.editor.basePrice} (${cur})`}
                type="number"
                inputMode="decimal"
                value={f.base_price}
                onChange={(v) => set("base_price", v)}
                error={fieldError("base_price")}
                required
              />
              <TextField label={`${t.editor.compareAt} (${cur})`} type="number" inputMode="decimal" value={f.compare_at_price} onChange={(v) => set("compare_at_price", v)} hint={t.common.optional} />
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Toggle label={t.editor.inStock} checked={f.in_stock} onChange={(v) => set("in_stock", v)} />
              <Toggle label={t.editor.active} checked={f.is_active} onChange={(v) => set("is_active", v)} />
              <Toggle label={t.editor.featured} checked={f.is_featured} onChange={(v) => set("is_featured", v)} />
            </div>
          </Section>
          <Section title={t.editor.basics}>
            <TextField label={t.editor.nameAr} value={f.name_ar} onChange={(v) => syncSlug({ name_ar: v })} error={fieldError("name_ar")} required />
            <TextField label={t.editor.subtitleAr} value={f.subtitle_ar} onChange={(v) => set("subtitle_ar", v)} />
            <TextArea label={t.editor.descriptionAr} value={f.description_ar} onChange={(v) => set("description_ar", v)} />
            <EnglishFields defaultOpen={!!product?.name_en}>
              <TextField label={t.editor.nameEn} value={f.name_en} onChange={(v) => syncSlug({ name_en: v })} dir="ltr" />
              <TextField label={t.editor.subtitleEn} value={f.subtitle_en} onChange={(v) => set("subtitle_en", v)} dir="ltr" />
              <TextArea label={t.editor.descriptionEn} value={f.description_en} onChange={(v) => set("description_en", v)} dir="ltr" />
            </EnglishFields>
          </Section>

          <Section title={t.editor.images}>
            <ImagesManager images={f.images} onChange={(v) => set("images", v)} folder={`products/${f.slug || "new"}`}
              onUploaded={onImageUploaded}
              colors={f.colors}
              onAssignColor={(imageIndex, colorIndex) =>
                set(
                  "colors",
                  f.colors.map((c, k) =>
                    k === colorIndex ? { ...c, image_index: imageIndex } : c.image_index === imageIndex ? { ...c, image_index: null } : c,
                  ),
                )
              }
            />
          </Section>

          <Section
            title={t.editor.colors}
            actions={
              <button
                type="button"
                className={btnOutline}
                disabled={f.colors.length >= 30}
                onClick={() => set("colors", [...f.colors, { name_ar: "", name_en: "", hex: "#1a1a1a", in_stock: true, image_index: null }])}
              >
                <Plus className="size-4" />
                {t.editor.addColor}
              </button>
            }
          >
            {fieldError("colors") && <p className="text-xs text-red-700">{errMessage}</p>}
            {f.colors.length === 0 && <p className="text-sm text-muted">{t.common.none}</p>}
            <ul className="space-y-3">
              {f.colors.map((c, i) => (
                <li key={i} className="space-y-3 border border-line bg-surface p-3">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
                    <label className="grid size-11 cursor-pointer place-items-center border border-line bg-card" title="HEX">
                      <span className="size-7 rounded-full ring-1 ring-line" style={{ background: c.hex }} />
                      <input type="color" value={c.hex} onChange={(e) => setColor(i, { hex: e.target.value })} className="sr-only" />
                    </label>
                    <TextField label={t.editor.colorName} value={c.name_ar} onChange={(v) => setColor(i, { name_ar: v })} error={fieldError(`colors.${i}.name_ar`)} />
                    <TextField label={t.editor.colorNameEn} value={c.name_en ?? ""} onChange={(v) => setColor(i, { name_en: v })} dir="ltr" />
                    <div className="flex items-center gap-1">
                      <Toggle label={t.products.inStock} checked={c.in_stock} onChange={(v) => setColor(i, { in_stock: v })} />
                      <button type="button" onClick={() => set("colors", f.colors.filter((_, k) => k !== i))} className={`${btnIcon} text-red-700`} aria-label={t.common.remove}>
                        <X className="size-4" />
                      </button>
                    </div>
                  </div>
                  {f.images.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-muted">{t.editor.colorImage}</p>
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        <button
                          type="button"
                          onClick={() => setColor(i, { image_index: null })}
                          aria-pressed={c.image_index == null}
                          className={`grid h-16 w-12 shrink-0 place-items-center border text-xs ${c.image_index == null ? "border-2 border-ink font-bold" : "border-line text-muted"}`}
                        >
                          {t.common.none}
                        </button>
                        {f.images.map((src, k) => (
                          <button
                            key={src}
                            type="button"
                            onClick={() => setColor(i, { image_index: k })}
                            aria-pressed={c.image_index === k}
                            aria-label={`#${k}`}
                            className={`relative h-16 w-12 shrink-0 overflow-hidden bg-product ${c.image_index === k ? "border-2 border-ink" : "border border-line"}`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={src} alt="" className="size-full object-cover" loading="lazy" />
                            <span className="absolute start-0 top-0 bg-ink/80 px-1 text-[10px] font-bold text-white tabular-nums">{k}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Section>

          <Section
            title={t.editor.sizes}
            actions={
              <div className="flex flex-wrap gap-1">
                <button type="button" className={btnOutline} onClick={() => preset("letters")}>
                  {t.editor.presetLetters}
                </button>
                <button type="button" className={btnOutline} onClick={() => preset("jeans")}>
                  {t.editor.presetJeans}
                </button>
                <button type="button" className={btnOutline} onClick={() => preset("one")}>
                  {t.editor.presetOne}
                </button>
              </div>
            }
          >
            {fieldError("sizes") && <p className="text-xs text-red-700">{errMessage}</p>}
            <ul className="space-y-3">
              {f.sizes.map((s, i) => (
                <li key={i} className="space-y-2 border border-line bg-surface p-3">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[7rem_minmax(0,1fr)_8rem_auto] sm:items-end">
                    <TextField label={t.editor.sizeLabel} value={s.label_ar} onChange={(v) => setSize(i, { label_ar: v })} error={fieldError(`sizes.${i}.label_ar`)} />
                    <TextField label={t.editor.sizeDetail} value={s.detail_ar ?? ""} onChange={(v) => setSize(i, { detail_ar: v })} />
                    <TextField
                      label={`${t.editor.sizePrice} (${cur})`}
                      type="number"
                      inputMode="decimal"
                      value={s.price_usd}
                      placeholder={f.base_price}
                      onChange={(v) => setSize(i, { price_usd: v })}
                    />
                    <div className="flex items-center gap-1">
                      <Toggle label={t.products.inStock} checked={s.in_stock} onChange={(v) => setSize(i, { in_stock: v })} />
                      <button type="button" onClick={() => set("sizes", f.sizes.filter((_, k) => k !== i))} className={`${btnIcon} text-red-700`} aria-label={t.common.remove}>
                        <X className="size-4" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" dir="ltr">
                    <TextField label={t.editor.sizeLabelEn} value={s.label_en ?? ""} onChange={(v) => setSize(i, { label_en: v })} dir="ltr" />
                    <TextField label={t.editor.sizeDetailEn} value={s.detail_en ?? ""} onChange={(v) => setSize(i, { detail_en: v })} dir="ltr" />
                  </div>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className={btnOutline}
              disabled={f.sizes.length >= 20}
              onClick={() => set("sizes", [...f.sizes, { label_ar: "", label_en: "", detail_ar: "", detail_en: "", price_usd: "", in_stock: true }])}
            >
              <Plus className="size-4" />
              {t.editor.addSize}
            </button>
          </Section>

          <Section title={t.editor.specs}>
            <div className="divide-y divide-line border border-line">
              {SPEC_KEYS.map((k) => (
                <div key={k} className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-[8rem_minmax(0,1fr)_minmax(0,1fr)] sm:items-center">
                  <span className="text-sm font-semibold">{t.editor.spec[k]}</span>
                  <input
                    aria-label={t.editor.spec[k]}
                    value={f.specs[k]?.ar ?? ""}
                    onChange={(e) => set("specs", { ...f.specs, [k]: { ar: e.target.value, en: f.specs[k]?.en ?? null } })}
                    className={inputCls}
                  />
                  <input
                    aria-label={`${t.editor.spec[k]} (EN)`}
                    dir="ltr"
                    placeholder="English"
                    value={f.specs[k]?.en ?? ""}
                    onChange={(e) => set("specs", { ...f.specs, [k]: { ar: f.specs[k]?.ar ?? "", en: e.target.value } })}
                    className={`${inputCls} font-latin`}
                  />
                </div>
              ))}
            </div>
          </Section>

          <Section title={t.editor.sizeGuide}>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="flex min-h-11 items-center gap-2 border border-line px-3 text-sm">
                <input type="radio" checked={!f.size_guide} onChange={() => set("size_guide", null)} className="size-4 accent-[var(--color-ink)]" />
                {t.editor.useCategoryGuide}
                {category && !category.default_size_guide && <span className="text-xs text-muted">({t.common.none})</span>}
              </label>
              <label className="flex min-h-11 items-center gap-2 border border-line px-3 text-sm">
                <input
                  type="radio"
                  checked={!!f.size_guide}
                  onChange={() => set("size_guide", category?.default_size_guide ?? DEFAULT_GUIDE)}
                  className="size-4 accent-[var(--color-ink)]"
                />
                {t.editor.customGuide}
              </label>
            </div>
            {f.size_guide && <SizeGuideBuilder value={f.size_guide} onChange={(g) => set("size_guide", g)} />}
          </Section>
        </div>

        <div className="space-y-5">
          <Section title={t.products.category}>
            <SelectField
              label={t.products.category}
              value={f.category_id}
              onChange={(v) => set("category_id", v)}
              options={[...categories.map((c) => ({ value: c.id, label: pick(c.name_ar, c.name_en) })), { value: "", label: t.products.noCategory }]}
            />
            <TextField label={t.editor.sku} value={f.sku} onChange={(v) => syncSlug({ sku: v.toUpperCase() })} dir="ltr" error={errors?.code === "sku" ? t.editor.errors.sku : fieldError("sku")} />
            <TextField
              label={t.common.slug}
              value={f.slug}
              onChange={(v) => {
                setSlugTouched(true);
                set("slug", v.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
              }}
              dir="ltr"
              hint={t.editor.slugHint}
              error={errors?.code === "slug" ? t.editor.errors.slug : fieldError("slug")}
            />
            <TextField label={t.common.sortOrder} type="number" value={f.sort_order} onChange={(v) => set("sort_order", v)} />
          </Section>
          {product && (
            <button type="button" onClick={onDelete} disabled={busy} className={`${btnDanger} w-full`}>
              <Trash2 className="size-4" />
              {t.common.delete}
            </button>
          )}
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 px-4 py-3 md:px-6">
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={autoTranslate && translateAvailable}
              disabled={!translateAvailable}
              onChange={(e) => setAutoTranslate(e.target.checked)}
              className="size-5 accent-[var(--color-ink)]"
            />
            <span className={translateAvailable ? "" : "text-muted"}>{t.editor.autoTranslate}</span>
          </label>
          <button type="button" onClick={onSave} disabled={busy || !f.name_ar.trim()} className={`${btnPrimary} min-w-40`}>
            <Save className="size-4" />
            {translating ? t.editor.translating : saving ? t.common.saving : t.common.save}
          </button>
        </div>
      </div>
    </div>
  );
}
