"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Languages, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { deleteCategory, saveCategory } from "@/app/admin/actions";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Sheet } from "@/components/ui/Sheet";
import { applyCategoryTexts, collectCategoryTexts } from "@/lib/admin/translation-keys";
import { requestTranslation, slugify } from "@/lib/admin/translate-client";
import type { Category, SizeGuide } from "@/types/store";
import { SingleImage } from "./ImageInputs";
import { DEFAULT_GUIDE, SizeGuideBuilder } from "./SizeGuideBuilder";
import { EnglishFields, StatusPill, TextField, Toggle, btnIcon, btnOutline, btnPrimary, useAdminT } from "./ui";

type Row = Category & { product_count: number };

interface Draft {
  id: string | null;
  name_ar: string;
  name_en: string;
  slug: string;
  image_url: string | null;
  default_size_guide: SizeGuide | null;
  sort_order: string;
  is_active: boolean;
}

const toDraft = (c: Row | null, nextOrder: number): Draft => ({
  id: c?.id ?? null,
  name_ar: c?.name_ar ?? "",
  name_en: c?.name_en ?? "",
  slug: c?.slug ?? "",
  image_url: c?.image_url ?? null,
  default_size_guide: c?.default_size_guide ?? null,
  sort_order: String(c?.sort_order ?? nextOrder),
  is_active: c?.is_active ?? true,
});

export function CategoriesManager({ categories, translateAvailable }: { categories: Row[]; translateAvailable: boolean }) {
  const t = useAdminT();
  const { pick } = usePrefs();
  const toast = useToast();
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const nextOrder = (categories.at(-1)?.sort_order ?? 0) + 10;

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  const translateDraft = async (d: Draft, silent = false): Promise<Draft> => {
    const texts = collectCategoryTexts(d);
    if (!Object.keys(texts).length) return d;
    const res = await requestTranslation(texts);
    if (!res.ok) {
      if (!silent || res.code !== "no_key") toast(res.code === "no_key" ? t.editor.translateUnavailable : t.editor.translateFailed);
      return d;
    }
    const next = applyCategoryTexts(d, res.texts);
    return { ...next, name_en: next.name_en ?? "", slug: d.slug || slugify(next.name_en) };
  };

  const save = () =>
    draft &&
    start(async () => {
      setError(null);
      const d = translateAvailable ? await translateDraft(draft, true) : draft;
      const slug = d.slug || slugify(d.name_en);
      const res = await saveCategory({ ...d, slug, sort_order: Number.parseInt(d.sort_order, 10) || 0 });
      if (!res.ok) {
        setError(res.code === "slug" ? t.editor.errors.slug : t.editor.errors.invalid);
        setDraft({ ...d, slug });
        return;
      }
      toast(t.categories.saved);
      setDraft(null);
      router.refresh();
    });

  const remove = (c: Row) => {
    if (!window.confirm(t.categories.deleteWarn(c.product_count))) return;
    start(async () => {
      const res = await deleteCategory(c.id);
      toast(res.ok ? t.categories.deleted : t.common.error);
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">{t.categories.title}</h1>
        <button type="button" className={btnPrimary} onClick={() => (setError(null), setDraft(toDraft(null, nextOrder)))}>
          <Plus className="size-4" />
          {t.categories.new}
        </button>
      </div>

      {categories.length === 0 ? (
        <p className="border border-line bg-card p-6 text-center text-sm text-muted">{t.categories.empty}</p>
      ) : (
        <ul className="divide-y divide-line border border-line bg-card">
          {categories.map((c) => (
            <li key={c.id} className="flex items-center gap-3 p-3 md:px-4">
              <span className="relative size-12 shrink-0 overflow-hidden border border-line bg-product">
                {c.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.image_url} alt="" className="absolute inset-0 size-full object-cover" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{pick(c.name_ar, c.name_en)}</p>
                <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span className="font-latin" dir="ltr">
                    /{c.slug}
                  </span>
                  <span>{t.categories.products(c.product_count)}</span>
                  {!c.is_active && <StatusPill tone="muted">{t.common.hidden}</StatusPill>}
                  {!c.name_en && <StatusPill tone="blue">{t.products.missingTr}</StatusPill>}
                </p>
              </div>
              <button type="button" className={btnIcon} aria-label={t.common.edit} onClick={() => (setError(null), setDraft(toDraft(c, nextOrder)))}>
                <Pencil className="size-4" />
              </button>
              <button type="button" className={`${btnIcon} text-red-700`} aria-label={t.common.delete} disabled={pending} onClick={() => remove(c)}>
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={!!draft}
        onClose={() => setDraft(null)}
        side="responsive"
        title={draft?.id ? t.common.edit : t.categories.new}
        footer={
          <div className="flex gap-2 border-t border-line bg-surface p-3">
            {translateAvailable && (
              <button type="button" className={btnOutline} disabled={pending} onClick={() => draft && start(async () => setDraft(await translateDraft(draft)))}>
                <Languages className="size-4" />
              </button>
            )}
            <button type="button" className={`${btnPrimary} flex-1`} disabled={pending || !draft?.name_ar.trim()} onClick={save}>
              <Save className="size-4" />
              {pending ? t.common.saving : t.common.save}
            </button>
          </div>
        }
      >
        {draft && (
          <div className="space-y-4 p-4">
            {error && <p className="border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <TextField label={t.categories.nameAr} value={draft.name_ar} onChange={(v) => set("name_ar", v)} required />
            <EnglishFields defaultOpen>
              <TextField
                label={t.categories.nameEn}
                value={draft.name_en}
                dir="ltr"
                onChange={(v) => setDraft((d) => (d ? { ...d, name_en: v, slug: d.id ? d.slug : slugify(v) } : d))}
              />
            </EnglishFields>
            <TextField label={t.common.slug} value={draft.slug} dir="ltr" hint={t.editor.slugHint} onChange={(v) => set("slug", v.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} />
            <div className="grid grid-cols-2 gap-3">
              <TextField label={t.common.sortOrder} type="number" value={draft.sort_order} onChange={(v) => set("sort_order", v)} />
              <div className="flex items-end">
                <Toggle label={t.common.active} checked={draft.is_active} onChange={(v) => set("is_active", v)} />
              </div>
            </div>
            <SingleImage label={t.common.image} value={draft.image_url} onChange={(v) => set("image_url", v)} folder="categories" aspect="aspect-[3/4]" maxWidth={800} />
            <div className="space-y-2 border-t border-line pt-4">
              <Toggle
                label={t.categories.defaultGuide}
                checked={!!draft.default_size_guide}
                onChange={(on) => set("default_size_guide", on ? DEFAULT_GUIDE : null)}
              />
              {draft.default_size_guide && <SizeGuideBuilder value={draft.default_size_guide} onChange={(g) => set("default_size_guide", g)} />}
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
