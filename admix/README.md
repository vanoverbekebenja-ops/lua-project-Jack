# AdMix — B2B Marketing Attribution Dashboard

Multi-touch attribution dashboard built for B2B companies with 6–18 month deal cycles.

## Stack

- **Frontend**: Next.js 14 App Router, TypeScript, Tailwind CSS, Recharts
- **Backend**: tRPC API routes
- **Database**: PostgreSQL + Prisma ORM
- **Auth**: NextAuth.js
- **Queue**: BullMQ (Redis) for async sync jobs

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
# Edit .env.local with your values
```

Required: `DATABASE_URL` and `REDIS_URL` at minimum.

### 3. Set up the database

```bash
npx prisma migrate dev --name init
npm run db:seed
```

### 4. Start the dev server

```bash
npm run dev
```

Open http://localhost:3000 — redirects to `/dashboard`.

### 5. Run the BullMQ worker (separate terminal)

```bash
npm run worker
```

The worker schedules HubSpot, Google Ads, and Meta syncs every 6 hours.

---

## OAuth App Setup

### HubSpot

1. Go to https://developers.hubspot.com and create a private app
2. Required scopes: `crm.objects.contacts.read`, `crm.objects.deals.read`
3. Copy the access token → `HUBSPOT_ACCESS_TOKEN`
4. For OAuth flow: create a public app, set `HUBSPOT_CLIENT_ID` and `HUBSPOT_CLIENT_SECRET`

### Google Ads

1. Enable the Google Ads API in Google Cloud Console
2. Create OAuth 2.0 credentials → `GOOGLE_ADS_CLIENT_ID`, `GOOGLE_ADS_CLIENT_SECRET`
3. Apply for a developer token at https://ads.google.com/home/tools/manager-accounts/
4. Set `GOOGLE_ADS_DEVELOPER_TOKEN` and `GOOGLE_ADS_CUSTOMER_ID`

### Meta

1. Create an app at https://developers.facebook.com
2. Add the Marketing API product
3. Generate a system user access token → `META_ACCESS_TOKEN`
4. Set `META_APP_ID`, `META_APP_SECRET`, and `META_AD_ACCOUNT_ID`

### LinkedIn

1. Create an app at https://www.linkedin.com/developers/apps
2. Request access to the Marketing Developer Platform
3. Set `LINKEDIN_CLIENT_ID` and `LINKEDIN_CLIENT_SECRET`

---

## Pages

| Route | Description |
|-------|-------------|
| `/dashboard` | KPI overview + channel performance table |
| `/pipeline` | Funnel visualization per channel, conversion rates, sales cycle |
| `/cohorts` | ROAS accumulation curves M1–M18, cohort table with maturity status |
| `/journeys` | Top 10 conversion paths, stage influence chart, multi-touch stats |
| `/efficiency` | Scorecard table, LTV:CAC chart, win rate vs deal size bubble chart |
| `/settings/integrations` | OAuth connect buttons, sync status, manual trigger |

## Attribution Models

All five models are computed and stored in the `Attribution` table:

- **last_click** — 100% credit to final touchpoint
- **first_click** — 100% credit to first touchpoint
- **linear** — Equal split across all touchpoints
- **time_decay** — Exponential decay, half-life = 7 days
- **data_driven** — Stage-weighted: awareness 20%, consideration 35%, decision 45%

## Manual Sync Trigger

```bash
curl -X POST http://localhost:3000/api/sync/hubspot
```
