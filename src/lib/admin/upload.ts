"use client";

import { compressImage } from "@/lib/image-compress";
import { supabaseBrowser } from "@/lib/supabase/browser";

export const MEDIA_BUCKET = "store-media";

/**
 * Compress in the browser, then upload straight to Supabase Storage with the
 * admin's cookie session (Storage RLS: admins only). Content-type and extension
 * always match the encoder's real output (webp, or jpeg on Safari/iOS).
 */
export async function uploadAdminImage(file: File, folder: string, opts?: { maxWidth?: number }): Promise<string> {
  const out = await compressImage(file, { maxWidth: opts?.maxWidth ?? 1200, quality: 0.82 });
  const safeFolder = folder.replace(/[^a-z0-9/_-]/gi, "-").replace(/\/+/g, "/").replace(/^\/|\/$/g, "") || "misc";
  const name = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.${out.ext}`;
  const path = `${safeFolder}/${name}`;
  const sb = supabaseBrowser();
  const { error } = await sb.storage.from(MEDIA_BUCKET).upload(path, out.blob, {
    contentType: out.type,
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return sb.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
}
