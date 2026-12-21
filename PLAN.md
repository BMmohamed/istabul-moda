# PLAN.md — إسطنبول موضة (Istanbul Moda)

Rules: see `CLAUDE.md`. After every phase run `npm run typecheck && npm run lint && npm run build`, then tick the box here.

## Roadmap

- [x] **Phase 1 — Foundation, Bilingual i18n (`ar`/`en`), Visual System (from `reference/`) & Homepage UI**
  - Scaffold Next.js 15 App Router, TypeScript, Tailwind CSS v4, SSR-safe `lang`/`dir` cookie + LocaleContext, `Cairo` & `Plus Jakarta Sans` (+ `Cormorant Garamond` for Latin eyebrows), logical CSS properties, and `src/i18n/{ar.ts,en.ts}` with `pickLocale(ar, en)` fallback.
  - Design tokens from `CLAUDE.md` §2 in `globals.css` `@theme`.
  - `scripts/prepare-photos.mjs` (sharp): `photos/<folder>` → `public/products/<slug>/<n>.webp` (1200w, q 0.82); logo → `public/brand/logo.webp` + favicon/apple-touch icons.
  - Create fashion models (`src/types/store.ts`) and the mock catalog from **Appendix A** (the 9 REAL products — no invented products). To exercise pagination/“Load More” at scale, a dev-only `MOCK_MULTIPLY` flag may clone them with `-copy-n` slugs; it is off by default and never active in production.
  - Build Homepage strictly matching `reference/`: Top bar (announcement, currency & language toggles), Sticky Header (logo + name + «أزياء تركية»), Debounced Search + Size/Sort/In-Stock filter bar (URL-synced), Hero Banner (positive z-index layering), Category Strip (text tabs), Lookbook 2-tile section, 2/3/4-col Product Grid (4:5 portrait cards, borderless heart, floating `+`, color dots), “Shop the Look” band, Paginated "Load More" counter, Trust Section, WhatsApp Inquiry Card, Footer.

- [x] **Phase 2 — Product Detail Page (with Size Guide), Smart Quick-Add, Cart Checkout Sheet & Wishlist**
  - `CartContext` & `WishlistContext` persisted in `localStorage` (unique key `${productId}__${colorNameAr ?? ''}__${sizeLabelAr ?? ''}` with bilingual labels).
  - Smart Quick-Add (`+`) + `QuickAddModal` (size availability badges + color swatches) with proper invisible-when-closed `Sheet.tsx`.
  - `/product/[slug]`: minimal header, interactive portrait gallery (auto-switches image when selecting a color with `image_index`), SKU & stock badge, live price, Color swatches, Size pills (greyed-out sold-out sizes), **Size Guide modal**, Specs card (fabric/fit/care), sticky bottom stepper + Add-to-Cart CTA.
  - Compact Floating Cart Pill opening Cart & Checkout Drawer (inline steppers, checkout form with Zod validation, WhatsApp CTA) + `/wishlist` page.

- [x] **Phase 3 — Hardened Supabase Schema (`pg_trgm`), Server Pagination & Verified WhatsApp Checkout RPC**
  - Write `supabase/migrations/`: `001_initial_schema.sql` (`extensions.pg_trgm`, normalized `search_text` trigger, indexes, `istanbul_invoice_seq`, `admin_users`, explicit table GRANTs + RLS, `store-media` bucket accepting webp/jpeg), `002_order_rpcs.sql` (`create_verified_order`, `get_order_by_token`, `update_pending_order` with `customer_edited_at` & row lock, `cancel_pending_order`, admin-only cleanup RPC, adaptive rounding), `003_seed_data.sql` (Appendix A catalog + categories; properly updating `store_settings` via `ON CONFLICT DO UPDATE`).
  - Upload processed product images + logo to `store-media` (`scripts/upload-seed-media.mjs`) and point seed rows at Storage URLs.
  - Wire Homepage & `/api/products` (no stale CDN cache) to real server-paginated Supabase queries, `/product/[slug]` with On-Demand ISR, and fail-loud production guard if env vars are missing.
  - Build `src/lib/whatsapp.ts` (clean Unicode `\u{...}` emojis) and wire `/api/orders/create` + confirmation view with iOS-safe WhatsApp trigger + tracking link.

- [x] **Phase 4 — Pre-Confirmation Order Editing (+ Add Product), Cancellation & Privacy Protection**
  - Build bilingual `/order/[code]` strictly requiring matching `edit_token` (blocks unauthorized access with clear Arabic/English message; masks street address when `delivered` or `cancelled`).
  - When `status === 'pending'` with valid token: edit quantities, remove items (min 1), **add another in-stock product via live search picker**, edit delivery details, save with server-computed change summary + one-tap "Send Update via WhatsApp" banner, or cancel with confirmation modal + "Notify Store of Cancellation via WhatsApp" button.
  - Handle `409` locked state gracefully if merchant confirms mid-edit (show updated status + direct WhatsApp button).
  - Add "طلباتي الأخيرة / My Recent Orders" inside navigation drawer.

- [x] **Phase 5 — Scalable Admin Dashboard (500+ Products), iOS-Safe Compression, Gemini Auto-Translate & Backup/Restore**
  - `/admin/login` (Supabase Auth + `admin_users` check) + Middleware securing `/admin/*` and `/api/admin/*`.
  - `src/lib/image-compress.ts` (WebP with automatic Safari/iOS JPEG fallback, maxWidth 1200, white fill for transparency).
  - `/api/admin/translate` via `@google/genai` (`gemini-2.5-flash`) tuned for fashion copy.
  - Admin modules:
    - `/admin` (KPIs + stale pending cleanup).
    - `/admin/orders` (paginated, search `IST-XXXX`/name, status filter, server-verified WhatsApp comparison modal, gold **"معدّل من العميل"** badge using `customer_edited_at`, 1-click status updates).
    - `/admin/products` (paginated 25/page, search name/SKU, category/stock filters, inline stock & price edits, Duplicate Product, Bulk Auto-Translate with progress bar, full editor with optional collapsible English fields + colors/sizes/specs/size-guide builders + multi-image uploader).
    - `/admin/categories` (bilingual CRUD + default size guide per category + WebP/JPEG thumbnail).
    - `/admin/settings` (bilingual store texts, logo/hero upload, WhatsApp number, single/dual currency & exchange rate live preview, socials).
    - **Backup & Restore (`/admin/backup` or tab in settings):** Export full JSON, Export Products CSV (UTF-8 BOM), Safe Zod-validated JSON Restore + local `scripts/backup-local.mjs` (`npm run backup`) for DB + incremental `store-media` media backup.
  - On-demand cache revalidation on every admin write.

- [x] **Phase 6 — Full Responsive Audit (`320px`–`1280px`), SEO, Live Verification & Vercel Readiness**
  - Audit zero horizontal overflow in both `ar` (`RTL`) and `en` (`LTR`) across `320px`, `375px`, `768px`, `1280px`.
  - Dynamic bilingual `generateMetadata` + OpenGraph, fast `sitemap.ts`, `robots.ts` (disallow `/admin`, `/order`), branded `not-found.tsx`, `error.tsx`, homepage-only `loading.tsx`, and Supabase `images.remotePatterns`.
  - Run `npm run typecheck && npm run lint && npm run build`, verify fail-loud Vercel guard, and produce `SETUP.md`.

---

## Appendix A — Real product catalog (from `photos/`)

Prices are **placeholders** (owner will edit later). `image_index` is 0-based into the folder's files sorted by name. Product names are generic — no third-party brand names in titles (see Open Questions).

### Categories
| slug | name_ar | name_en |
|---|---|---|
| `sets` | أطقم | Sets & Tracksuits |
| `dresses` | فساتين | Dresses |
| `knitwear` | كنزات وتريكو | Knitwear |
| `activewear` | ملابس رياضية | Activewear |
| `jeans` | جينز | Jeans |

Default sizes (sets/dresses/activewear; sweater = one size «مقاس حر»): S «45-55 كغ», M «55-65 كغ», L «65-75 كغ», XL «75-85 كغ». Jeans: waist 28/30/32/34/36.

| # | Folder | slug / SKU | name_ar / name_en | Category | Price | Colors → image_index |
|---|---|---|---|---|---|---|
| 1 | `موديل` (9 imgs) | `hooded-bomber-track-set` / IM-101 | طقم بومبر بقبعة مع بنطال مخطط / Hooded Bomber & Striped Track Set | sets | $55 | بيج وأسود #D8C7A8→6 · عنابي وكريمي #6E1F2A→7 · بيج وبني #C9B48E→8 · بني وزهري #4A3328→5 · زهري ورمادي #E8C4C8→4 |
| 2 | `موديل2` (4 imgs) | `satin-panel-hoodie-set` / IM-102 | طقم هودي بتفاصيل ساتان / Satin-Panel Hoodie Set | sets | $60 | بني #4A2F25→0 · أخضر زمردي #2F5A3F→1 · أسود #1A1A1A→2 · بني وبيج #B89A7A→3 |
| 3 | `موديل 3` (11 imgs) | `embroidered-zip-hoodie-set` / IM-103 | طقم هودي سحاب بتطريز مجدول / Braided-Embroidery Zip Hoodie Set | sets | $45 | أسود #1C1C1E→0 · أزرق #4A6382→1 · رمادي فاتح #B8B8B8→2 · بني #4A2A22→3 · وردي غامق #B8706F→4 · جملي #B39478→5 · بيج #B8AE92→6 · رمادي فحمي #4A4C50→7 · عنابي #6A1A2A→8 · كريمي #EDE6D6→10 |
| 4 | `موديل 4` (10 imgs) | `leopard-print-hoodie-set` / IM-104 | طقم هودي بنقشة النمر مع بنطال جوجر / Leopard Print Hoodie & Jogger Set | sets | $50 | أزرق ثلجي #BFD3E6→3 · زهري #E8C2C8→4 · أبيض #F2F2F0→5 · جملي #B9864E→7 · كريمي #EDE3CF→9 |
| 5 | `موديل 5` (6 imgs) | `draped-off-shoulder-midi-dress` / IM-105 | فستان ميدي مكشوف الكتفين بإبزيم ذهبي / Draped Off-Shoulder Midi Dress | dresses | $40 | بني #4A2C22→0 · بنفسجي #4A2A4E→1 · أحمر #C81E24→2 · سماوي #B5CDE6→3 · عنابي #6A1424→4 · أسود #151515→5 |
| 6 | `موديل 6` (7 imgs) | `chunky-rib-turtleneck` / IM-106 | كنزة صوف مضلعة برقبة عالية / Chunky Ribbed Turtleneck Sweater | knitwear | $30 | رمادي فحمي #4E4E52→0 · أسود #1C1C1E→1 · أزرق فاتح #B5C9DE→2 · توتي #A83A62→3 · أزرق #7A9BD0→4 · أخضر مريمي #8FA88A→5 · رمادي فاتح #B0B0AE→6 |
| 7 | `موديل 7` (3 imgs) | `three-piece-active-set` / IM-107 | طقم رياضي 3 قطع (جاكيت + توب + ليغنز) / 3-Piece Active Set | activewear | $48 | موف وردي #9A6A78→0 · رمادي ليلكي #8C8090→1 · أسود #151515→2 |
| 8 | `موديل 8` (4 imgs) | `fleece-frog-button-track-set` / IM-108 | طقم فليس بأزرار مجدولة / Fleece Frog-Button Track Set | sets | $52 | أسود #1A1A1A→0 · بني #4A2E26→1 · رمادي فحمي #4A4C50→2 · بيج طوبي #9C8670→3 |
| 9 | `موديل 9` (9 imgs, 3:4) | `wide-leg-jeans` / IM-109 | بنطال جينز واسع / Wide-Leg Jeans | jeans | $35 | أزرق داكن #2C3E63 · أزرق متوسط #4A6A9A · أزرق فاتح #7E9CC0 · زيتي مغسول #6E7462 (no image_index — group shots) |

Notes:
- `موديل 4` mixes two styles: graphic pullover (imgs 0,1,2,6,8) and plain zip-up (imgs 3,4,5,7,9). Catalog above maps colors to the zip-up shots; pullover shots stay in the gallery. Split into two products if the owner prefers (see Open Questions).
- `موديل 9` contains near-duplicate shots (#6≈#4, #7≈#3, #9≈#8, 1-based); `prepare-photos` skips #6, #7, #9 → 6 unique images.
- `موديل` and `موديل 3` have both back and front views; first gallery image = a front view.
- Hero / lookbook / “Shop the Look” lifestyle photos in `reference/` are **not** in `photos/`; until the owner uploads hero imagery via `/admin/settings`, use product flat-lays on an ink background.

## Phase 1 notes
- Source of truth for mock data: `src/data/catalog.ts` (image order per product is set there; `image_index` refers to that order, not the folder order).
- Store settings mock: `src/lib/store-settings.ts` — exchange rate `13000` USD→ل.س and dual currency ON are **placeholders**; WhatsApp number comes from `STORE_WHATSAPP_NUMBER` (card shows “coming soon” when unset).
- Hero uses a product flat-lay (`embroidered-zip-hoodie-set/06.webp`) until a lifestyle photo is uploaded.
- Locale/currency live in cookies (`im_locale`, `im_currency`), so storefront pages render dynamically. Phase 3 must reconcile this with On-Demand ISR for `/product/[slug]` (e.g. render locale-neutral data from cache and localize in client/RSC per request).

## Phase 2 notes
- `/api/orders/create` already accepts ONLY the §5 shape (no prices), re-prices every line from the catalog, rejects sold-out / missing colors & sizes with `409 {code:"stock", unavailable:[cartKeys]}`, and returns `503 {code:"no_whatsapp"}` when `STORE_WHATSAPP_NUMBER` is unset. Phase 3 swaps its body for the `create_verified_order` RPC (invoice `IST-XXXX`, snapshot, edit token, locked rate) and adds the tracking link + Update/Cancel templates to `src/lib/whatsapp.ts`.
- WhatsApp opens from a real link tap on a “ready” screen (iOS-safe, no async `window.open`).
- `formatMoney` wraps prefix currencies in LTR isolates (U+2066/U+2069) so «$140» never flips to «140$» in Arabic text; «ل.س» amounts are left as plain text.
- Region field is free text with Syrian-governorate suggestions (`src/data/regions.ts`) — placeholder until the delivery area is confirmed.
- localStorage keys: `im_cart_v1`, `im_wishlist_v1`, `im_checkout_v1` (saved delivery details), plus `im_locale` / `im_currency`.

## Phase 3 notes
- Supabase project **istanbul-moda** (ref `loruztwejhitgaenpzzz`, eu-central-1, free plan) lives in the owner's *second* Supabase account (the main one is at its 2-free-project limit). Migrations 001–004 + the read-policy fix are applied; `.env.local` holds the URL + publishable key.
- `supabase/migrations/003_seed_data.sql` is GENERATED from `src/data/catalog.ts` (`npm run seed:sql`); edit the catalog file, regenerate, re-apply. `src/data/catalog.ts` is no longer imported by the app.
- Re-running 003 never overwrites `store_settings.whatsapp_number` / `exchange_rate` (owner-managed).
- Checkout is OFF until the owner sets the number: `update store_settings set whatsapp_number = '9639XXXXXXXX' where id = 1;` (until /admin/settings in Phase 5). The storefront caches settings for 60 s.
- ~~Product images still point at `public/products/**`.~~ **Done 2026-12-21:** `npm run upload-media` uploaded 60 product images + logo (61 files) to `store-media`; all `products.images`, `logo_url` and `hero_image_url` now use Storage URLs, and the hard-coded Lookbook / Shop-the-Look images use `mediaUrl()` (`src/lib/media.ts`). `public/products/**` stays in git as a fallback copy. `npm run upload-media` (needs `SUPABASE_SERVICE_ROLE_KEY`, never committed) uploads them to `store-media` and rewrites `products.images`.
- Anon RLS: anon gets `is_active` read policies only (anon cannot execute `is_admin()`); orders table has NO anon grants — shoppers only reach orders through `create_verified_order`, `get_order_by_token`, `update_pending_order`, `cancel_pending_order`. Supabase's advisor flags these four as "anon can execute security definer" — intentional, each requires the code + UUID token.
- `/order/IST-XXXX` (read-only in Phase 3) needs `?token=` or the token saved on this device (`im_orders_v1`); otherwise it shows only the required "رابط تتبع الطلب غير مكتمل…" message. Editing/cancel UI shipped in Phase 4.
- Cart/wishlist storage keys bumped to `im_cart_v2` / `im_wishlist_v2` (product ids became UUIDs).
- WhatsApp text strips bidi isolate marks from prices (some WhatsApp builds show U+2066/U+2069 as boxes).
- Builds refuse to start without `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (next.config.ts); there is no mock fallback anywhere.
- Test orders created during verification were deleted and `istanbul_invoice_seq` reset — the first real order is **IST-1001**.

## Phase 4 notes
- Routes: `POST /api/orders/[code]/update` and `/cancel` (Zod; body carries the UUID token — never prices). Both answer `409 {code:'locked', order, contact_url}` once the merchant moved the order past `pending`; the UI then shows the new status + a direct WhatsApp button.
- Change summary («🔄 تعديل الكمية / ➕ إضافة / ➖ حذف / 🏠 تم تحديث بيانات التوصيل») is computed on the SERVER from the RPC's `previous` snapshot; the client estimate is display-only.
- Add-product picker reuses `/api/products?inStock=1&q=` (debounced 300 ms, first page only — never the full catalog).
- "طلباتي الأخيرة" in the menu drawer lists this device's last 5 order links (`im_orders_v1`); opening a full link also saves it.
- Verified: wrong/cross token → 404, qty 21 / empty items → 400, client `unit_price` ignored, merchant-confirm mid-edit → 409 without changing the order, cancel twice → 409, address masked after cancel, 320 px EN + 375 px AR no overflow. Test orders deleted; sequence reset to IST-1001.

## Phase 5 notes
- **First admin (owner action):** create the user in Supabase Dashboard → Authentication → Users (email + password), then run
  `insert into public.admin_users (user_id) select id from auth.users where email = 'OWNER@EMAIL';` — sign in at `/admin/login`.
- Auth: `@supabase/ssr` cookie session. `src/middleware.ts` (Node runtime) guards `/admin/*` (redirect to `/admin/login?next=`) and `/api/admin/*` (401/403 JSON) with `auth.getUser()` + an `admin_users` row; every page/action/route re-checks with `requireAdmin()`. All admin reads/writes run as the signed-in admin through RLS — no service-role key in the app.
- `supabase/migrations/005_admin.sql` (applied): `admin_dashboard_stats`, `admin_cancel_stale_pending` (pending → cancelled after N days), `admin_restore_backup` (one transaction, upsert-only, re-syncs `istanbul_invoice_seq`), `grant insert on orders to authenticated` (RLS admin-only). All three check `is_admin()`, pin `search_path`, revoked from anon.
- Uploads: `src/lib/image-compress.ts` (canvas → WebP 0.82 @1200px; detects Safari/iOS returning PNG → JPEG on white, `.jpg` + `image/jpeg`) → `src/lib/admin/upload.ts` uploads straight from the browser to `store-media` (Storage RLS: admins), so no image passes through a 4.5 MB function body.
- Translation: `/api/admin/translate` (`{texts}` → strict JSON via `responseJsonSchema`, `gemini-2.5-flash`), `/api/admin/translate/products` (bulk, ≤5 ids/call; the list page loops with a progress bar). Only EMPTY English fields are filled (`src/lib/admin/translation-keys.ts`), never manual copy. Missing `GEMINI_API_KEY` → 503 + buttons disabled; Gemini failure → 502 and the editor saves without it.
- Revalidation (`src/lib/admin/revalidate.ts`): product writes → `revalidateTag('products')` + `product:<old & new slug>` + `revalidatePath('/product/<slug>')` + `/`; categories/settings/restore → their tags + `revalidatePath('/', 'layout')`. Storefront pages are per-request (locale/currency cookies) and the cached `unstable_cache` reads never touch cookies, so one purge refreshes both languages/currencies.
- Orders: status changes are plain RLS updates (the row lock makes a racing `update_pending_order` return 409 `locked`). The "server-verified" WhatsApp message is rebuilt from the DB snapshot; pasting the received message highlights lines that differ. Gold «معدّل من العميل» badge = `customer_edited_at` (new tokens `--color-gold`, `--color-gold-pale`).
- Backup: `/api/admin/backup/export` (JSON, 1,000-row chunks), `/api/admin/backup/products-csv` (UTF-8 BOM, CRLF, formula-injection safe), `/api/admin/backup/restore` (Zod `backupSchema` → dry-run counts → confirm → RPC). `npm run backup` = `scripts/backup-local.mjs` (service-role key) → `backups/db/*.json` + incremental `backups/media/**` (skips files with the same size).
- Duplicates start hidden with `-copy[-n]` slug and no SKU. Deleting a product keeps its Storage files (cleanup is manual for now).
- Verified without an admin login: typecheck/lint/build clean; guards (302 → login, 401 on every `/api/admin/*`); login page renders with no cart overlay; RPCs exercised as a temporary admin inside a rolled-back transaction (stats, full round-trip restore of all 9 products/5 categories/settings, stale cleanup); all live rows pass the editor + backup Zod schemas. **Not yet clicked through signed-in** (needs the owner's admin account) and Gemini not called (no key in `.env.local`).

## Phase 6 notes
- Overflow audit: 8 pages (`/`, `/?cat=sets`, two PDPs incl. 3:4 jeans, `/wishlist`, `/order/IST-1001` blocked view, 404, `/admin/login`) × 320/375/768/1280 × AR/EN = 64 checks, **0 px horizontal overflow**, correct `dir` everywhere (iframes at exact widths, dev server). Signed-in `/admin/*` screens were not audited (no admin account yet).
- SEO: `metadataBase` from `src/lib/seo.ts` (`NEXT_PUBLIC_SITE_URL` → Vercel production URL → deployment URL → localhost). Home: bilingual title/description, canonical (`/` or `/?cat=`), OG `ar_SY`/`en_US` + alternate, hero/category image, `noindex,follow` on filtered/search/paged URLs. PDP: `name — category`, description = copy + colors + price, canonical, up to 4 OG images, `product:price:*` + availability; unknown slug → real HTTP 404.
- `robots.ts` disallows `/admin`, `/api/`, `/order`, `/wishlist`. `sitemap.ts` = home + categories + active products (slug/updated_at only, 1,000-row chunks), rendered per request from `unstable_cache` tagged `products`/`categories` (admin writes purge it). It cannot be prerendered because the Supabase client is `no-store`.
- `not-found.tsx` (bilingual, branded, 404 status), `error.tsx` (bilingual, retry), `global-error.tsx` (static AR/EN fallback). Homepage moved to `src/app/(store)/(home)/` so `loading.tsx` applies to `/` only.
- `images.remotePatterns` verified: `/_next/image` accepts `https://loruztwejhitgaenpzzz.supabase.co/storage/v1/object/public/store-media/**`, rejects other hosts/buckets.
- Fail-loud guard verified: `next build` without the Supabase vars exits 1 with the `[istanbul-moda] … must be set` error.
- `SETUP.md` added. Git initialised; `.env*` (except example), `photos/`, `reference/`, `backups/`, `.claude/settings.local.json` are ignored.

## Open Questions (owner)
1. Brand marks: several photos show third-party logos/characters (three-stripe/trefoil marks, «alo», a cartoon character). Product titles above stay generic; confirm you are fine selling/showing these images.
2. Split `موديل 4` into two products (pullover vs. zip-up)?
3. Arabic font: keep `Cairo` (spec) or switch to the reference look (closer to IBM Plex Sans Arabic)?
4. Hero & lookbook imagery: provide lifestyle photos, or keep product-based hero for now?
5. WhatsApp number, governorates list (reference shows «دمشق» → Syria; secondary currency ل.س?), and exchange rate.
