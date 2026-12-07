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

1. Import the GitHub repository in Vercel.
2. **Root Directory:** `apps/web`. Vercel detects Next.js and pnpm; Turborepo builds the shared packages first.
3. Add the environment variables from `.env.example` (at least `DATABASE_URL`, `DIRECT_URL`, `APP_URL`, `APP_ROOT_DOMAIN`, `AUTH_SECRET`).
4. Domains: add `sabicart.ng` and the wildcard `*.sabicart.ng` so every store subdomain reaches the app.
5. Run `pnpm db:deploy` (with `DIRECT_URL` set) to apply database migrations.
