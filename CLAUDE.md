# CLAUDE.md — إسطنبول موضة (Istanbul Moda)

## 1. Project Identity & Core Stack
- **Store Name:** إسطنبول موضة / Istanbul Moda (header in `reference/` renders it as «اسطنبول موضة» with subtitle «أزياء تركية»; logo tagline: "STYLE FOR YOU").
- **Domain:** Modern Fashion & Apparel E-Commerce (scaled for 500+ products). Copy voice addresses women (feminine imperative: «أضيفي إلى السلة», «استعرضي القطع», «اكتشفي»).
- **Languages:** Bilingual Arabic (`ar`, `dir="rtl"`, default) & English (`en`, `dir="ltr"`). Instant toggle persisted in cookie + `localStorage` (SSR-safe, zero direction flash).
- **Fallback Rule:** All `*_en` database fields are OPTIONAL. Always render `field_en || field_ar` in English mode so untranslated items never appear blank.
- **Stack:** Next.js 15 (App Router, TypeScript), Tailwind CSS v4, Supabase (PostgreSQL, Storage, Auth, RPC), Lucide React, Zod, `@google/genai` (admin-only auto-translation).
- **Deployment:** Vercel (Server Components + On-Demand ISR; NEVER pre-generate all product slugs at build time).
- **Invoice Prefix:** `IST-` starting at `IST-1001` via PostgreSQL sequence `istanbul_invoice_seq`.
- **Source assets:** `reference/` = UI screenshots (source of truth for look & feel). `photos/` = REAL product photos, one folder per product (see `PLAN.md` → Appendix A). `photos/logo.jpeg` = brand logo. Never ship invented products alongside the real ones in production.

## 2. Visual Design System (extracted from `reference/`)

Reference files: `reference/01-homepage-mobile.webp`, `reference/02-cart-checkout-drawer.png`, `reference/03-product-detail.webp`. Hex values below were pixel-sampled from them.

### 2.1 Color tokens (defined in `src/app/globals.css` `@theme` → Tailwind classes `bg-ink`, `text-muted`, `border-line`, `bg-mist`, `bg-product`, …)
| Token | Hex | Usage (as seen in reference) |
|---|---|---|
| `--color-ink` | `#0F1A2E` | Header bg, hero gradient end, primary CTA bg, selected size pill, cart pill, stepper text, headings |
| `--color-ink-soft` | `#16243D` | Hover/pressed state for ink surfaces (derived, +4% lightness) |
| `--color-surface` | `#FAFBFD` | Page background, cart item cards, drawer footer/checkout area, close button bg |
| `--color-card` | `#FFFFFF` | Drawer header, inputs, product-card “+” button, size pills (unselected), category strip |
| `--color-mist` | `#F0F4F7` | Info boxes («توصيل لكل المحافظات») |
| `--color-line` | `#DCE3EC` | All 1px borders: inputs, dividers, cart cards, steppers, size pills (`#DDE4ED` ≈ same) |
| `--color-muted` | `#5A677A` | Secondary text: prices on cards, item meta («جملي · قياس M»), labels («الإجمالي»), inactive tabs |
| `--color-accent` | `#1E6FB8` | Brand blue: drawer top border (2px), CTA 1px border on ink buttons, active thumbnail border, hero CTA outline, «شحن سريع» link text, cart icon in drawer title |
| `--color-accent-bright` | `#2270B7` | Cart count badge (bg) on header bag icon |
| `--color-accent-sky` | `#BAE6FD` | Header subtitle «أزياء تركية», small highlights on ink backgrounds |
| `--color-accent-pale` | `#A0C8ED` | Subtle selected outlines on light bg (gallery thumb ring) |
| `--color-product` | `#EDE8E0` | Product-photo backdrop tone (warm beige of `photos/`) — use as image placeholder/skeleton color |
| `--color-gold` / `--color-gold-pale` | `#B7892F` / `#F6EEDB` | Admin only: «معدّل من العميل» (customer-edited) order badge |

Logo palette (for favicon/OG only): navy `#010E1F` / `#03132A`, royal blue `#0048A0`→`#2F6FE0` glow, silver `#75787D`.

**Contrast rule:** white text on `ink`; ink text on `surface`/`card`; never place `text-muted` on `ink`.

### 2.2 Typography
- Arabic: `Cairo` (per stack spec) — weights 400/600/700. ⚠️ Reference screenshots look closer to *IBM Plex Sans Arabic*; we use Cairo unless the owner switches (one-line change in `src/app/fonts.ts`; fonts are applied per `html[lang]` in `globals.css`).
- English/Latin UI: `Plus Jakarta Sans` 400/600/700.
- **Editorial eyebrow (Latin serif):** reference uses an uppercase, widely letter-spaced serif for labels like `ISTANBUL COUTURE • FALL / WINTER`, `LOOKBOOK`, `SHOP THE LOOK`, `ISTANBUL ATELIER • COATS`. Use `Cormorant Garamond` 500 via `next/font/google`, `text-[11px] tracking-[0.25em] uppercase`. Shown in both locales (decorative, Latin only).
- Scale (mobile → desktop): hero title `text-3xl/text-5xl font-bold leading-tight`; section titles `text-xl font-bold`; PDP title `text-2xl/3xl font-bold`; card name `text-sm font-semibold`; card price `text-sm text-muted`; meta `text-xs`.
- `tabular-nums` on ALL prices, totals, steppers, badges.

### 2.3 Shape, spacing & elevation
- **Corners are sharp.** Buttons, inputs, size pills, cards, steppers, thumbnails: `rounded-none` or at most `rounded-[2px]`. Only exceptions: cart pill (`rounded-full`), color swatches and badges (`rounded-full`), logo (circle).
- Page gutter: `16px` mobile (`px-4`), `24px` tablet, max content width `1280px` centered on desktop.
- Section vertical rhythm: `py-6` mobile / `py-10` desktop; section header row = title at `start`, eyebrow/count at `end`.
- Borders 1px `line`; no drop shadows on cards. Only the floating cart pill and open sheets get a soft shadow (`0 8px 24px rgb(15 26 46 / 0.18)`).
- Touch targets ≥ 44px (steppers, swatches hit-area, header icons).

### 2.4 Image proportions
- **All real product photos are 1790×2240 = exactly 4:5 portrait** (except `photos/موديل 9` jeans: ~809×1080 ≈ 3:4, staged on racks).
- Product cards & PDP main gallery: `aspect-[4/5]`, `object-cover`, bg `product-bg`. (Reference cards measure ≈3:4 and PDP ≈2:3, but those crops would cut sleeves off the flat-lay real photos → 4:5 wins.)
- Cart line thumbnail: `48×60` (4:5). PDP thumbnails row: 3 visible, `aspect-[4/5]`, active = 2px `accent` border.

### 2.5 Component notes (from `reference/`)
- **Header (sticky, `bg-ink`, h≈64px):** RTL order start→end: ☰ menu, 🔍 search | centered: circular logo (40px, `photos/logo.jpeg` with `rounded-full` + 1px accent ring) + store name (white, `font-bold text-lg`, truncates on 320px) with sky subtitle «أزياء تركية» below | end: language toggle `AR/EN` (white `text-sm font-semibold`, 2px `accent` underline on active) + bag icon with `accent-bright` count badge.
- **PDP header (minimal):** back arrow at start, centered logo + name, heart at end.
- **Hero:** full-bleed photo, `ink` gradient from bottom (`from-ink via-ink/60 to-transparent`), content anchored bottom-start: serif eyebrow (light grey), white bold 2-line title, outlined CTA (`border border-accent text-white`, sharp corners, arrow icon pointing toward reading direction). Layering: image/overlay `z-0`, content `z-10` (never negative z-index).
- **Category strip:** white bar of horizontally scrollable photo cards (`aspect-[3/4]`, `w-26` mobile / `w-36` desktop) with bottom `ink` gradient + white centered name; active card = 3px `accent` frame. Image = category `image_url`, else its newest product photo. «الكل / All» is a solid `ink` card with a grid icon. Categories with no active product are hidden from the strip. Bottom 1px `line` border.
- **Product card:** borderless; image on `product-bg`; outline heart icon at top-end corner (no circle bg); floating square `+` button (32px, white, 1px `line` border) at bottom-end of image; below: name (`ink`, semibold, 1 line clamp), price (`text-muted`, tabular), up to 4 color dots (12px, selected dot has 2px ring with gap). Grid: 2 cols mobile / 3 tablet / 4 desktop, gap `12px`/`16px`.
- **Shop the Look:** full-width lifestyle photo + white bar «إطلالة … — 3 قطع» with outlined «استعرضي القطع» button.
- **Floating cart pill:** fixed bottom, `end-4`, `rounded-full bg-ink text-white`, 1px `accent` border, bag icon + «السلة (2) • 240$». Hidden when cart empty.
- **Cart & checkout drawer (bottom sheet on mobile, side sheet on ≥768px):** 2px `accent` top border; white header with title «حقيبة التسوق» + accent bag icon at start and a 48px square close button (bg `surface`, 1px `line`) at end; line items as `surface` cards with 1px `line` border: thumbnail at start, name bold + meta «اللون · قياس S · $95» muted, bordered stepper `- 1 +` at end; checkout area on `surface`: 2-col grid «الاسم» + «المحافظة», full-width «العنوان التفصيلي» (placeholder «مثال: أبو رمانة · الشارع الرئيسي»), total row («الإجمالي» muted / `$240` bold), full-width ink CTA with accent border + chat icon «تأكيد الطلب عبر واتساب». Closed state MUST be `invisible pointer-events-none`.
- **PDP:** gallery → thumbnails → eyebrow + bordered stock badge «متوفر» (end) → title → subtitle muted → price row (`$145` bold at end, accent «شحن سريع للمحافظات» at start) → divider → «اللون» label + selected color name in accent → 32px swatches (selected: 2px ink ring with 2px gap) → «القياس» + «القياس المختار: M» → 4-col size pills (selected `bg-ink text-white`, sold-out greyed + line-through) → «دليل المقاسات» link → specs card (rows: key muted at start, value bold at end, 1px dividers) → `muted-surface` delivery box → sticky bottom bar: bordered stepper + ink CTA «أضيفي إلى السلة • 145$».

### 2.6 Hardened UI Rules (ZERO REGRESSIONS)
- Use CSS logical properties (`ps-`, `pe-`, `ms-`, `me-`, `start-`, `end-`, `text-start`) everywhere so RTL and LTR mirror seamlessly. Directional icons (arrows, chevrons) flip with `rtl:rotate-180`.
- Never use negative z-index (`-z-10`) for hero background images over colored containers; use explicit positive layering (`z-0` image/overlay, `z-10` content).
- Closed drawers/sheets/modals (`Sheet.tsx`) MUST become `invisible`/`pointer-events-none` after closing animation so short dialogs never peek into view on desktop.
- Zero horizontal overflow across `320px`, `375px`, `768px`, and `1280px` in BOTH Arabic (`RTL`) and English (`LTR`); allow header store title to truncate cleanly on `320px`.

## 3. Scalability Architecture (400–500+ Products — CRITICAL)
1. **Server-Side Pagination Only:** NEVER fetch all rows of `products` to the client. Default page size: `20` on storefront, `25` in admin. Sync filters in URL (`?cat=&q=&size=&sort=&inStock=&page=`). Do NOT CDN-cache `/api/products` with stale `s-maxage` headers.
2. **Fast Bilingual Search:** Trigger-updated `search_text` column combining normalized Arabic (`أ/إ/آ→ا`, `ة→ه`, `ى→ي`) + English name/subtitle + SKU, indexed with `extensions.pg_trgm` GIN index. Debounce search input `300ms`. Keep JS and SQL normalization 100% identical.
3. **Automatic Client-Side Image Compression (iOS/Safari-Safe):** In `src/lib/image-compress.ts`, compress every admin upload in browser via `<canvas>` (`maxWidth: 1200`, `quality: 0.82`) to `image/webp`. If the browser cannot encode WebP (Safari / iOS returns PNG silently), **gracefully fall back to `image/jpeg`** (filling transparent areas with `#FFFFFF`) with matching `.jpg` extension and `image/jpeg` content-type. Bucket `store-media` must accept both `image/webp` and `image/jpeg`.
4. **On-Demand ISR & Fail-Loud Production Guard:** Use `dynamicParams = true` on `/product/[slug]`, avoid `loading.tsx` on `/product/[slug]` so missing slugs return true HTTP `404` (keep skeleton `loading.tsx` on homepage), trigger `revalidatePath`/`revalidateTag` on every admin write, and **fail loudly on Vercel builds/runtime if Supabase env vars are missing** (never silently fall back to mock data or placeholder WhatsApp numbers in production).
5. **Seed images:** original `photos/` files (~1–2 MB each) are never served directly. `scripts/prepare-photos.mjs` (sharp) converts them to 1200px-wide WebP @0.82 with ASCII names (`public/products/<slug>/<n>.webp`) for Phase 1–2; Phase 3 uploads the same files to `store-media`.

## 4. Fashion Product Schema, Currency & AI Auto-Translation
- **Apparel-Specific Options per Product:**
  - `sku` (text, optional unique code e.g. `IM-104`).
  - `colors` (JSONB, optional): `[{ "name_ar": "أسود", "name_en": "Black", "hex": "#181614", "in_stock": true, "image_index": 0 }]` (selecting a color smoothly jumps gallery to `image_index` if provided).
  - `sizes` (JSONB, optional — clothing sizes/fits): `[{ "label_ar": "M", "label_en": "M", "detail_ar": "55-65 كغ", "detail_en": "55-65 kg", "price_usd": null, "in_stock": true }]` (`price_usd` is optional override; if null, use `base_price_usd`).
  - `specs` (JSONB, optional): Fabric (`الخامة`), Fit (`القصة`), Season (`الموسم`), Care (`تعليمات الغسيل`), Origin (`بلد المنشأ`).
  - `size_guide` (JSONB or text, optional per product or default per category) shown in a clean modal ("دليل المقاسات / Size Guide") on `/product/[slug]`.
- **Smart Quick-Add (`+`):** Product with no colors & no sizes → instant add + localized toast. Product with colors or sizes → open `QuickAddModal` bottom sheet.
- **Flexible Currency Engine:** Store base prices in `base_price` (`USD` or merchant's primary currency configured in `store_settings`), with optional secondary currency toggle (e.g., `USD | ل.س` or `TRY | USD`, configurable in `/admin/settings`). Apply **adaptive rounding** identically in BOTH JS (`src/lib/currency.ts`) and PostgreSQL RPCs (`rate >= 5000` → nearest 1,000; `rate >= 500` → nearest 100; `rate < 500` → nearest 10 or exact integer).
- **AI Auto-Translation (Admin-Only, Save-Once):**
  - Admin-protected `/api/admin/translate` using `@google/genai` (`gemini-2.5-flash` via `GEMINI_API_KEY`) with strict JSON output tuned for fashion & apparel terminology.
  - One-click translate in Product/Category editors, auto-translate empty English fields on save (default ON), and Bulk Auto-Translate in `/admin/products` with progress bar. Returns clean `503`/`502` errors and falls back gracefully if key is missing.

## 5. Security, Verified WhatsApp Checkout & Pre-Confirmation Editing (CRITICAL)
1. **NEVER trust client-sent prices or totals.**
2. `/api/orders/create` validates via Zod and calls security-definer RPC `create_verified_order` passing ONLY `{ customer_name, region_or_city, address, notes, display_currency, locale, items: [{ product_id, color_name_ar, size_label_ar, quantity }] }`.
3. Server fetches authoritative prices from `products`, validates product/color/size stock, locks exchange rate, computes exact totals, generates sequential `IST-XXXX` + UUID `edit_token`, saves immutable snapshot, and returns verified totals + WhatsApp URL.
4. **WhatsApp Message Formatting (`src/lib/whatsapp.ts`):**
   - Write ALL emojis as clean JS Unicode escapes (`\u{...}`) so zero `�` replacement characters ever appear on iOS/Android/Web.
   - Support 3 distinct message templates: **Create (`طلب جديد — IST-XXXX`)**, **Update (`تعديل على الطلب — IST-XXXX` with server-computed change summary)**, and **Cancel (`إلغاء الطلب — IST-XXXX`)**.
5. **Customer Self-Service (`/order/[code]?token=...`):**
   - Strictly require matching UUID `edit_token` (from URL or customer's own `localStorage`). Opening `/order/IST-XXXX` without token MUST block all order details and show a clear message: *"رابط تتبع الطلب غير مكتمل أو غير صالح. يرجى فتح الرابط الكامل من رسالة الواتساب."*
   - While `status === 'pending'` with valid token: allow editing quantities, removing items (min 1), **adding another in-stock product via live search picker**, editing delivery details, or cancelling. Server recalculates totals at the locked exchange rate, locks the row during update, and stamps `customer_edited_at` (separate from `updated_at`).
   - If merchant confirms/ships while customer is editing, reject with `409` locked, refresh order status, and show a direct WhatsApp button.
   - Mask detailed street address once `status` is `delivered` or `cancelled`.
6. **Auth, RLS & Grants:** Protect `/admin/*` and `/api/admin/*` via Supabase Auth + `admin_users` table + Next.js Middleware. Include explicit SQL table `GRANT` statements alongside strict RLS policies for new Supabase projects, pin `search_path` on functions, and revoke anonymous access from admin cleanup RPCs.

## 6. Database Schema (Supabase PostgreSQL)
- `admin_users`: `user_id (uuid pk references auth.users)`
- `categories`: `id`, `name_ar`, `name_en`, `slug (unique)`, `image_url`, `default_size_guide (jsonb)`, `sort_order`, `is_active`, `created_at`
- `products`: `id`, `category_id (fk)`, `sku (unique, nullable)`, `name_ar`, `name_en`, `slug (unique)`, `subtitle_ar`, `subtitle_en`, `description_ar`, `description_en`, `base_price (numeric)`, `compare_at_price (numeric, nullable)`, `images (text[])`, `colors (jsonb)`, `sizes (jsonb)`, `specs (jsonb)`, `size_guide (jsonb, nullable)`, `search_text (text)`, `in_stock (bool)`, `is_featured (bool)`, `is_active (bool)`, `sort_order (int)`, `created_at`, `updated_at`
- `orders`: `id`, `invoice_code (unique)`, `edit_token (uuid default gen_random_uuid())`, `customer_name`, `city`, `address`, `notes`, `items (jsonb)`, `display_currency`, `exchange_rate_snapshot`, `total_base (numeric)`, `total_secondary (numeric)`, `status ('pending'|'confirmed'|'shipped'|'delivered'|'cancelled')`, `customer_edited_at (timestamptz, nullable)`, `created_at`, `updated_at`
- `store_settings`: single-row (`id = 1`) with bilingual store name, announcement, hero badge/title, `logo_url`, `hero_image_url`, `whatsapp_number`, `primary_currency`, `secondary_currency`, `enable_dual_currency (bool)`, `exchange_rate (numeric)`, `default_currency`, `instagram_url`, `facebook_url`, `updated_at`.
- **Indexes:** `GIN (search_text extensions.gin_trgm_ops)`, `products(category_id, is_active, sort_order)`, `products(is_active, created_at DESC)`, `orders(status, created_at DESC)`.

## 7. Backup, Recovery & Engineering Discipline
- Include admin-only Backup & Restore (`/api/admin/backup/export` JSON, `/api/admin/backup/products-csv` UTF-8 BOM for Excel, `/api/admin/backup/restore` Zod-validated upsert) + local `scripts/backup-local.mjs` (`npm run backup`) downloading DB JSON + incremental `store-media` files into git-ignored `backups/`.
- Run `npm run typecheck && npm run lint && npm run build` after every phase and update checkboxes in `PLAN.md`.
- `photos/` (originals) and `backups/` are git-ignored; only processed `public/products/**` WebP files are committed until Phase 3 moves them to Supabase Storage.
