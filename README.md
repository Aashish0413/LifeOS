# LifeOS — Frontend

A feature-based React + TypeScript + Vite application using Tailwind CSS.

## Requirements
- Node.js 20.19+ or 22.12+
- npm

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (usually http://localhost:5173).

## Build

```bash
npm run build
npm run preview
```

## Project conventions
- `src/app`: app setup, routes and layouts.
- `src/components`: reusable UI shared across features.
- `src/features`: each product module owns its pages, components, hooks, services and types.
- `src/services`: shared API and application services.
- `src/lib`: configured libraries and constants.
- `src/types`: shared TypeScript types.
- `src/utils`: formatting and helper functions.

Finance is intentionally isolated under `features/finance`. Do not put income, expenses, balances, budgets or financial charts on the main Dashboard.

## Backend / AI assistant
The frontend currently uses placeholder pages and local UI scaffolding. Connect API calls through `src/services/api.ts` and feature service files. Keep future AI assistant UI and API integration in a separate feature/module so it does not couple every page to AI logic.
