# SETUP — إسطنبول موضة / Istanbul Moda

Next.js 15 (App Router) · Tailwind v4 · Supabase · Vercel. Rules live in `CLAUDE.md`, history in `PLAN.md`.

## 1. Requirements
- Node.js 22+ (tested on 24), npm.
- A Supabase project (free plan is fine).

## 2. Environment
Copy `.env.example` → `.env.local` and fill in:

| Variable | Where | Required |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | app + Vercel | **yes** — build fails without it |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | app + Vercel | **yes** — build fails without it |
| `NEXT_PUBLIC_SITE_URL` | Vercel | recommended (canonical URLs, sitemap, WhatsApp links) |
| `GEMINI_API_KEY` | Vercel (server only) | optional — enables admin auto-translate |
| `SUPABASE_SERVICE_ROLE_KEY` | **local `.env.local` only** | only for `npm run upload-media` / `npm run backup` |

Never put the service-role key on Vercel or in a `NEXT_PUBLIC_*` variable.

## 3. Database
Run the migrations in order in the Supabase SQL editor (or `supabase db push`):

```
supabase/migrations/001_initial_schema.sql   tables, search trigger, RLS, store-media bucket
supabase/migrations/002_order_rpcs.sql       verified order RPCs
supabase/migrations/003_seed_data.sql        categories + 9 real products (npm run seed:sql regenerates it)
supabase/migrations/004_catalog_helpers.sql
supabase/migrations/005_admin.sql            dashboard KPIs, cleanup, restore
```

Create the first admin: Supabase → Authentication → Users → *Add user* (email + password), then

```sql
insert into public.admin_users (user_id) select id from auth.users where email = 'you@example.com';
```

Sign in at `/admin/login`, then set the WhatsApp number, currency and exchange rate in **/admin/settings** (checkout stays off until a WhatsApp number is set).

## 4. Images
- `npm run prepare-photos` then `npm run upload-media` — `photos/` originals → 1200px WebP (q 0.82) in `public/products/` (temporary, git-ignored) → uploaded to the `store-media` bucket. The site serves images only from Supabase Storage.
- `npm run upload-media` — optional: copy them into the `store-media` bucket and repoint rows.
- Admin uploads are compressed in the browser (WebP, JPEG fallback on iPhone/Safari) and go straight to `store-media`.

## 5. Develop & check
```
npm install
npm run dev                      # http://localhost:3000
npm run typecheck && npm run lint && npm run build
```

## 6. Deploy (Vercel)
1. Import the Git repo in Vercel (framework: Next.js, defaults).
2. Add the env vars from §2 (Production + Preview).
3. Deploy. Product pages render on demand and are cached; every admin save refreshes them immediately.
4. Check `/robots.txt` and `/sitemap.xml` on the live domain.

## 7. Backups
- `/admin/backup`: full JSON export, products CSV (Excel-ready), validated restore (insert/update only, never deletes).
- `npm run backup` (local, needs the service-role key): DB JSON + incremental `store-media` mirror into `backups/` (git-ignored).

## Fail-loud guard
`next.config.ts` throws during `next build` / `next start` if the Supabase URL or publishable key is missing — there is no mock-data fallback.
