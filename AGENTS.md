# KobaCart: guide for AI coding assistants

Read this whole file before you change anything. The detailed rules are in `.cursor/rules/`.

## What KobaCart is

KobaCart (the code still says SabiCart in many places) lets sellers in Nigeria and nearby countries open an online store in minutes.
- Each seller gets `slug.kobacart.com`, or uses their own domain.
- Buyers pay online with Paystack, by direct bank transfer to the seller, or order on WhatsApp.
- It is run by AdharaEdu Tech Solutions Limited (Enugu).

**KobaCart never holds anyone's money.** That means no wallets, balances, withdrawals, escrow or pooled payouts. Paystack pays sellers directly, through a subaccount split or the seller's own Paystack account. Never write code or text that suggests otherwise.

## Repo layout

```
apps/web/            Next.js 16.5 App Router: website, dashboard, admin, storefronts, API routes
  src/app/           Routes
    _home/           Marketing home page
    dashboard/       Seller dashboard; shell.tsx = sidebar, phone bar and page header
    admin/           KobaCart staff admin (ADMIN_EMAILS only)
    s/[host]/        Storefronts (proxy.ts rewrites subdomains and custom domains here)
    api/             Route handlers: paystack webhook, cron, og images, auth, store JSON
    onboarding/ login/ account/ track/ pay/ review/ report/ legal/
  src/server/        Server-only code: db access, payments, orders, email, storage
  src/lib/           Code shared by server and client (no secrets, no db)
  src/components/    Shared React components (ui.tsx has btn, Field, Input, Card)
  public/templates/  Storefront template HTML/JS; public/sc/store.js is the checkout script
apps/api/            NestJS backend (future). Keep server logic portable to it.
packages/core/       Pure business logic (money, totals, plans, configure, tenant, import). Unit tested.
packages/db/         Prisma 7 schema, hand-written SQL migrations, generated client
packages/ui/         Design tokens (tokens.css) and cn()
```

## Commands (from the repo root unless stated)

| Task | Command |
|---|---|
| Install | `pnpm install` |
| Dev server | `pnpm dev` (http://localhost:3000) |
| Typecheck | `cd apps/web && npx tsc --noEmit -p .` |
| Lint | `pnpm lint` (2 warnings already exist) |
| Format | `pnpm exec biome check --write <paths>` |
| Core tests | `cd packages/core && npx vitest run` (`plans > enforces limits` was already failing; it is unrelated) |
| Build | `pnpm --filter @sabicart/web build` (needs a database running) |
| Prisma client | `pnpm db:generate` |

Run typecheck, lint and the relevant tests before you call a task done.

## The rules that matter most

1. **The preview is the design source of truth.**
   - Approved designs live in the "KobaCart – Site Preview" artifact, which Claude maintains.
   - New features and new screens get designed and approved there first.
   - Don't invent new UI. If a task needs a screen the preview doesn't have, stop and say so.
   - When you restyle a page, match the preview exactly: spacing, sizes, colours, wording.
2. **Never push to `main` or deploy unless the owner explicitly asks.**
   - Vercel deploys `main` automatically and runs migrations on deploy.
   - Work on a branch, commit, and stop.
3. **Never commit secrets.** The repo is public.
   - No `.env` files, keys or tokens. Real values live only in Vercel.
   - Check your staged diff before every commit.
4. **No fake data in the live app.**
   - No made-up numbers, testimonials, reviews, "money held" or escrow promises, and no promised response times.
   - If a feature has no backend yet, show a "Coming soon" box with the waitlist button (`dashboard/soon.tsx`, `waitlist-button.tsx`).
5. **Keep the backend portable.**
   - Business rules go in `packages/core` (pure functions) or `apps/web/src/server/*`, never inside React components.
   - Server actions stay thin: check the session, validate with zod, call a server function, revalidate.
6. **Money is always integers in minor units** (kobo for NGN). Display it with `formatMoney()` from `@sabicart/core`.
7. **Identity data:** for BVN/NIN, store only the match result and the last 4 digits. Never log or display full numbers.

## Commit messages

Use a plain subject line saying what changed for the user. End with the author line the owner asks for.
