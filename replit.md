# PropIntel — UK Property Investment Intelligence Platform

A production-grade buy-to-let investment analysis platform for UK property investors. Analyses any UK property with SDLT calculations, mortgage modelling, investment scoring, scenario analysis, Land Registry comparables, EPC data, postcode analytics, and AI-generated recommendations.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080, served at /api)
- `pnpm --filter @workspace/property-platform run dev` — run the React frontend (port 22232, served at /)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string (auto-provided)
- Optional env: `EPC_API_KEY` — DLUHC EPC API key (https://epc.opendatacommunities.org/)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 + pino logging
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Frontend: React 19 + Vite + Tailwind CSS + shadcn/ui + Recharts + wouter + TanStack Query

## Where things live

- `lib/api-spec/openapi.yaml` — source of truth for all API contracts (20+ endpoints)
- `lib/api-client-react/src/generated/api.ts` — generated TanStack Query hooks (frontend)
- `lib/api-zod/src/generated/api.ts` — generated Zod schemas (backend validation)
- `lib/db/src/schema.ts` — DB schema (properties, property_analysis, saved_scenarios, postcode_metrics, comparable_sales)
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/api-server/src/services/` — business logic services
- `artifacts/property-platform/src/pages/` — React pages

## Backend Services

- `financialEngine.ts` — SDLT/stamp duty, mortgage amortization, full P&L metrics
- `investmentScoring.ts` — 7-component scoring engine (0-100 with grades A+–F)
- `scenarioAnalysis.ts` — Optimistic/Realistic/Stress Test scenario modelling
- `ukDataIntegrations.ts` — HM Land Registry SPARQL, EPC API, ONS HPI, rental/postcode estimates
- `recommendations.ts` — Explainable recommendation engine (positive/warning/risk/opportunity/info)

## Frontend Pages

- `/` — Portfolio Dashboard (metrics, yield distribution chart, top performers)
- `/analyse` — Property Analyser (main feature — full analysis form + rich results display)
- `/properties` — Saved Properties (sortable table with filters)
- `/properties/:id` — Property Detail (full analysis view for saved property)
- `/market` — UK Market Overview (regional price/yield charts, live mortgage rates)
- `/scenarios` — Scenario Planner (saved scenario comparisons)

## Architecture decisions

- Contract-first API: OpenAPI spec drives Orval codegen for both React Query hooks and Zod validators
- Land Registry SPARQL endpoint is public — no API key needed for sold price data
- EPC data requires DLUHC API key (free to register); falls back gracefully to null when key absent
- Mortgage rates are hardcoded market data (May 2025) — integrate Moneyfacts for live rates
- Synthetic fallbacks for all external data sources prevent broken UI on API failures
- Orval zod output uses `mode: "single"` — do NOT change to split mode (causes TS2308 duplicate exports)

## Product

A precision investment analysis tool for serious UK BTL investors. Enter a property address, postcode, price, rent, and mortgage terms — get back: SDLT breakdown, net yield, monthly cash flow, investment grade (A+–F), 7-component score breakdown, three scenario comparisons, comparable sold prices from Land Registry, area analytics, EPC data, and prioritised recommendations.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- `pnpm --filter @workspace/api-spec run codegen` must be re-run after any OpenAPI spec change
- `lib/api-zod/src/index.ts` must only export `export * from "./generated/api"` — adding `./generated/types` causes TS2308 duplicate export errors
- Do not add leaf workspace packages to root `tsconfig.json` references
- Land Registry SPARQL has rate limits — all external calls use retry with exponential backoff
- `artifacts/property-platform` workflow binds to PORT env var, not a hardcoded port

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
