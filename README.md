# SabiCart

**By Sabi Hustle.** Turn Instagram and WhatsApp into a real online store: product links that open straight to checkout, delivery fees set once, and payments to the seller's bank.

## What's in this repository

| Folder          | What it is                                                                                                                                                             |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web`      | Next.js (App Router): marketing site, onboarding, seller dashboard, every storefront (`name.sabicart.ng` or a custom domain), and the API for now. Deployed on Vercel. |
| `apps/api`      | NestJS backend for later. Same business rules, same API, packaged with Docker for a VPS.                                                                               |
| `packages/core` | Business rules shared by both apps: money, totals and fees, plan limits, order status flow, opening hours, store links. Plain TypeScript with unit tests.              |
| `packages/db`   | Prisma schema and client (Neon on Vercel, plain Postgres on a VPS).                                                                                                    |
| `packages/ui`   | Design tokens (colours, fonts, motion) as Tailwind v4 theme.                                                                                                           |

## Getting started

```bash
corepack enable          # gives you pnpm
pnpm install
cp .env.example .env     # fill in DATABASE_URL / DIRECT_URL from Neon
pnpm db:generate
pnpm db:migrate          # creates the tables
pnpm db:seed             # optional: Àṣà Atelier demo store
pnpm dev                 # http://localhost:3000
```

Store subdomains work locally too: open `http://asa-atelier.localhost:3000`.

## Everyday commands

| Command                     | Does                           |
| --------------------------- | ------------------------------ |
| `pnpm dev`                  | Run the web app                |
| `pnpm dev:api`              | Run the NestJS API on :4000    |
| `pnpm test`                 | Unit tests                     |
| `pnpm typecheck`            | TypeScript checks              |
| `pnpm lint` / `pnpm format` | Biome lint and format          |
| `pnpm build`                | Production build of everything |

## Switching to NestJS later

1. Deploy `apps/api` to the VPS: `docker compose -f apps/api/docker-compose.yml up -d` (set `DB_DRIVER=pg`).
2. Set `API_BASE_URL` in Vercel to the API's address.
3. Redeploy the web app. Nothing else changes; both serve the same routes from `@sabicart/core`.

## Images

`STORAGE_DRIVER=cloudinary` now. When Cloudflare R2 keys are ready, fill in the `R2_*` values and set `STORAGE_DRIVER=r2`.

## Money

Every amount is an integer in the currency's minor unit (kobo for naira). Use `formatMoney()` from `@sabicart/core` to display it.

## Secrets

Never commit `.env`. Production values live in Vercel → Project → Settings → Environment Variables.

## Deploying the web app on Vercel

1. Import `Feelzcode/Sabicart` in Vercel. Set **Root Directory** to `apps/web`. Leave the build and install commands empty: `apps/web/vercel.json` sets them.
2. Add the environment variables below (Settings → Environment Variables, for Production and Preview).
3. Deploy. Each build runs `prisma migrate deploy` first, so the database tables are created or updated automatically.
4. Check `https://<your-app>/api/health?db=1` returns `"db":"ok"`.
5. When the domain is ready: add `sabicart.ng` and the wildcard `*.sabicart.ng` in Vercel → Domains, then set `APP_URL=https://sabicart.ng` and `APP_ROOT_DOMAIN=sabicart.ng`. Until then stores open at `<APP_URL>/s/<store-link>`.

| Variable                                                  | Needed                 | Where to get it                                                                                                                                                          |
| --------------------------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`                                            | Yes                    | Neon → Connect → **pooled** connection string                                                                                                                            |
| `DIRECT_URL`                                              | Yes                    | Neon → Connect → turn off "Connection pooling" → direct string (used for migrations)                                                                                     |
| `DB_DRIVER`                                               | Yes                    | `neon`                                                                                                                                                                   |
| `APP_URL`                                                 | Yes                    | Your Vercel URL for now, e.g. `https://sabicart.vercel.app` (no trailing slash)                                                                                          |
| `APP_ROOT_DOMAIN`                                         | Yes                    | Same host without `https://`, e.g. `sabicart.vercel.app`. Later `sabicart.ng`                                                                                            |
| `AUTH_SECRET`                                             | Yes                    | `openssl rand -base64 48`                                                                                                                                                |
| `ENCRYPTION_KEY`                                          | Yes                    | `openssl rand -base64 32` (exactly 32 bytes). Never change it once sellers have saved Paystack keys                                                                      |
| `RESEND_API_KEY`                                          | Yes                    | resend.com → API Keys. Login codes are emailed with it                                                                                                                   |
| `EMAIL_FROM`                                              | Yes                    | e.g. `SabiCart <hello@sabicart.ng>` after verifying the domain in Resend. Before that, `SabiCart <onboarding@resend.dev>` only delivers to your own Resend account email |
| `PAYSTACK_SECRET_KEY`                                     | Recommended            | Paystack → Settings → API Keys. Bank list and the free account-name check                                                                                                |
| `PAYSTACK_PUBLIC_KEY`                                     | Recommended            | Same page                                                                                                                                                                |
| `GOOGLE_CLIENT_ID`                                        | Optional               | Google Cloud → APIs & Services → Credentials → OAuth client (Web). Redirect URI: `<APP_URL>/api/auth/google/callback`. The Google button only shows when both are set    |
| `GOOGLE_CLIENT_SECRET`                                    | Optional               | Same place                                                                                                                                                               |
| `STORAGE_DRIVER`, `CLOUDINARY_*`                          | Later (products step)  | cloudinary.com → Dashboard                                                                                                                                               |
| `R2_*`                                                    | Later                  | Cloudflare → R2                                                                                                                                                          |
| `VERCEL_API_TOKEN`, `VERCEL_PROJECT_ID`, `VERCEL_TEAM_ID` | Later (custom domains) | Vercel → Account → Tokens; Project → Settings                                                                                                                            |
| `API_BASE_URL`                                            | Leave empty            | Only set when switching to the NestJS API                                                                                                                                |
