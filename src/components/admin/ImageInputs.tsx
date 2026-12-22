"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ImagePlus, Loader2, Star, X } from "lucide-react";
import { useToast } from "@/components/providers/ToastProvider";
import { uploadAdminImage } from "@/lib/admin/upload";
import { isImageFile } from "@/lib/image-compress";
import { btnOutline, useAdminT } from "./ui";

/** Multi-image gallery uploader (compress → store-media), reorder + remove. */
export function ImagesManager({
  images,
  onChange,
  folder,
  onUploaded,
  colors,
  onAssignColor,
}: {
  images: string[];
  onChange: (next: string[]) => void;
  folder: string;
  /** Product colors: shows a "which color is this photo?" picker under each photo. */
  colors?: { name_ar: string; hex: string; image_index?: number | null }[];
  /** colorIndex = null clears the photo's color. */
  onAssignColor?: (imageIndex: number, colorIndex: number | null) => void;
  /** Called after each upload with the ORIGINAL file name (used to link colors to photos). */
  onUploaded?: (originalName: string, url: string) => void;
}) {
  const t = useAdminT();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);

  const addFiles = async (files: FileList | null) => {
    const list = Array.from(files ?? []).filter(isImageFile).slice(0, 30 - images.length);
    if (!list.length) return;
    setBusy(list.length);
    let current = images;
    for (const file of list) {
      try {
        const url = await uploadAdminImage(file, folder);
        current = [...current, url];
        onChange(current);
        onUploaded?.(file.name, url);
      } catch (e) {
        toast(`${t.common.error} (${e instanceof Error ? e.message : "upload"})`);
      }
      setBusy((n) => n - 1);
    }
    if (input.current) input.current.value = "";
  };

  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= images.length) return;
    const next = [...images];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {images.map((src, i) => (
          <li key={src} className={`relative border ${i === 0 ? "border-2 border-accent" : "border-line"} bg-product`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" className="aspect-[4/5] w-full object-cover" loading="lazy" />
            <span className="absolute start-1 top-1 bg-ink/80 px-1.5 text-[11px] font-bold text-white tabular-nums">{i}</span>
            {i === 0 && <Star className="absolute end-1 top-1 size-4 fill-accent text-accent" />}
            <div className="flex border-t border-line bg-card">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={t.editor.moveStart} className="grid h-9 flex-1 place-items-center disabled:opacity-30">
                <ChevronRight className="size-4 ltr:rotate-180" />
              </button>
              <button type="button" onClick={() => onChange(images.filter((_, k) => k !== i))} aria-label={t.common.remove} className="grid h-9 flex-1 place-items-center text-red-700">
                <X className="size-4" />
              </button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === images.length - 1} aria-label={t.editor.moveEnd} className="grid h-9 flex-1 place-items-center disabled:opacity-30">
                <ChevronLeft className="size-4 ltr:rotate-180" />
              </button>
            </div>
            {colors && onAssignColor && colors.length > 0 && (
              <div className="flex items-center gap-1 border-t border-line bg-card px-1">
                <span
                  aria-hidden
                  className="size-3 shrink-0 rounded-full ring-1 ring-line"
                  style={{ background: colors.find((c) => c.image_index === i)?.hex ?? "transparent" }}
                />
                <select
                  aria-label={t.editor.colors}
                  value={String(colors.findIndex((c) => c.image_index === i))}
                  onChange={(e) => onAssignColor(i, e.target.value === "-1" ? null : Number(e.target.value))}
                  className="min-h-9 w-full min-w-0 bg-transparent text-xs outline-none"
                >
                  <option value="-1">{t.common.none}</option>
                  {colors.map((c, k) => (
                    <option key={k} value={k}>
                      {c.name_ar || `#${k + 1}`}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </li>
        ))}
        {Array.from({ length: busy }).map((_, i) => (
          <li key={`busy-${i}`} className="grid aspect-[4/5] place-items-center border border-dashed border-line bg-product">
            <Loader2 className="size-5 animate-spin text-muted" />
          </li>
        ))}
      </ul>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => addFiles(e.target.files)} />
      <button type="button" onClick={() => input.current?.click()} disabled={busy > 0} className={btnOutline}>
        <ImagePlus className="size-4" />
        {busy ? t.common.uploading : t.common.upload}
      </button>
      <p className="text-xs text-muted">{t.editor.imagesHint}</p>
    </div>
  );
}

/** Single image (logo / hero / category thumbnail). */
export function SingleImage({
  value,
  onChange,
  folder,
  label,
  aspect = "aspect-square",
  maxWidth,
  allowClear = true,
}: {
  value: string | null;
  onChange: (v: string | null) => void;
  folder: string;
  label: string;
  aspect?: string;
  maxWidth?: number;
  allowClear?: boolean;
}) {
  const t = useAdminT();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const pickFile = async (file: File | undefined) => {
    if (!file || !isImageFile(file)) return;
    setBusy(true);
    try {
      onChange(await uploadAdminImage(file, folder, { maxWidth }));
    } catch (e) {
      toast(`${t.common.error} (${e instanceof Error ? e.message : "upload"})`);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-muted">{label}</p>
      <div className="flex items-end gap-3">
        <div className={`relative w-28 shrink-0 overflow-hidden border border-line bg-product ${aspect}`}>
          {value && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" className="absolute inset-0 size-full object-cover" />
          )}
          {busy && (
            <span className="absolute inset-0 grid place-items-center bg-card/70">
              <Loader2 className="size-5 animate-spin" />
            </span>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pickFile(e.target.files?.[0])} />
          <button type="button" onClick={() => input.current?.click()} disabled={busy} className={btnOutline}>
            <ImagePlus className="size-4" />
            {busy ? t.common.uploading : t.common.upload}
          </button>
          {allowClear && value && (
            <button type="button" onClick={() => onChange(null)} className="min-h-9 text-start text-xs font-semibold text-red-700">
              {t.common.remove}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
