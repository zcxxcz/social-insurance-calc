# Mini Social Insurance Calculator

A lightweight internal tool for importing city standards and salary data from Excel, calculating company social insurance contribution fees, and reviewing results in a web table.

## Tech Stack

- Next.js 16 (App Router) + React 19 + TypeScript
- Tailwind CSS 4
- Supabase (Postgres + API)
- SheetJS (`xlsx`) for Excel parsing

## Project Structure

- `app/` - pages and API routes
  - `app/page.tsx` - home page
  - `app/upload/page.tsx` - file import + calculation trigger
  - `app/results/page.tsx` - results table
  - `app/api/import/route.ts` - Excel import endpoint
  - `app/api/calculate/route.ts` - calculation endpoint
- `lib/excel/parser.ts` - Excel parsing and normalization rules
- `lib/calculations/companyFee.ts` - pure calculation logic
- `lib/supabase/` - typed browser/server Supabase clients
- `schema.sql` - database setup SQL
- `scripts/test-import.js` - parser + edge-case validation script

## Setup

### 1) Install dependencies

```bash
npm install
```

### 2) Configure environment variables

Copy `.env.example` to `.env.local` and fill in values:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
SUPABASE_PROJECT_REF=<project-ref>
```

### 3) Create Supabase tables

Run `schema.sql` in Supabase SQL Editor.

### 4) Start the app

```bash
npm run dev
```

Open `http://localhost:3000`.

## Usage Workflow

1. Go to `/upload`.
2. Upload `cities.xlsx` and/or `salaries.xlsx`.
3. Click `上传数据` to import rows into Supabase.
4. Click `执行计算并存储结果` to compute latest-year Foshan company fees.
5. Go to `/results` to view `employee_name`, `avg_salary`, `contribution_base`, `company_fee`.

## Validation and Testing

### Parser + edge case checks (F21/F22)

Run:

```bash
npm run test:import
```

This script verifies:
- Real-file parsing for `cities.xlsx` and `salaries.xlsx`
- Header typo alias handling (`city_namte` -> `city_name`)
- Year/month normalization behavior
- Edge cases:
  - salary below `base_min`
  - salary above `base_max`
  - salary within range
  - missing city standard data
  - no salaries for selected year

### Production build check

```bash
npm run build
```

### E2E page-load screenshots

Captured screenshots are saved in:
- `docs/screenshots/home.png`
- `docs/screenshots/upload.png`
- `docs/screenshots/results.png`

## Database Schema

### `cities`

| Column | Type | Notes |
|---|---|---|
| `id` | `int` | Primary key |
| `city_name` | `text` | City name |
| `year` | `text` | Year as text, e.g. `2024` |
| `base_min` | `int` | Lower contribution base bound |
| `base_max` | `int` | Upper contribution base bound |
| `rate` | `double precision` | Simplified company contribution rate |

Unique constraint: `(city_name, year)`

### `salaries`

| Column | Type | Notes |
|---|---|---|
| `id` | `int` | Primary key |
| `employee_id` | `text` | Employee identifier |
| `employee_name` | `text` | Display name |
| `month` | `text` | Year-month text, e.g. `202401` |
| `salary_amount` | `int` | Monthly salary |

Unique constraint: `(employee_id, month)`

### `results`

| Column | Type | Notes |
|---|---|---|
| `id` | `int` | Primary key (re-generated each calculation run) |
| `employee_name` | `text` | Display name |
| `avg_salary` | `double precision` | Average monthly salary in selected year |
| `contribution_base` | `double precision` | Clamped base used for fee |
| `company_fee` | `double precision` | `contribution_base * rate` |

## Known Limitations

- The calculation target city is fixed to `佛山` in MVP (`lib/calculations/companyFee.ts`).
- `/results` requires valid Supabase public env vars; missing env configuration will show an error state.
- `month` normalization enforces numeric text and minimum 6-digit padding; values longer than 6 digits are currently preserved.
- This MVP does not split by insurance categories (uses a single simplified `rate`).
