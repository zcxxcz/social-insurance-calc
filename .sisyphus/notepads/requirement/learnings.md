# Requirement Learnings

## 2026-02-17

- What was done:
  - Initialized a Next.js 16 App Router project with TypeScript in the existing workspace.
  - Configured Tailwind + PostCSS files and created `tailwind.config.ts` / `postcss.config.js`.
  - Implemented required `app/` routes: home, upload, results, and API scaffolds (`/api/import`, `/api/calculate`).
  - Added base global styling conventions for container/card/button/table and set an admin-focused visual theme.
  - Created `lib/supabase`, `lib/excel`, and `lib/calculations` directories with starter utility files.

- Key decisions made:
  - Kept latest stable Next.js and App Router from `create-next-app`.
  - Used `IBM Plex Sans` + `IBM Plex Mono` to match a professional data-tool aesthetic.
  - Standardized shared UI conventions through reusable CSS classes in `app/globals.css`.

- Issues encountered:
  - `create-next-app` could not bootstrap in a non-empty root directory; solved by scaffolding in a temp folder and copying files into the current workspace.
  - An initial patch accidentally created an incorrect root file; corrected and recreated the notepad files at the required path.

## 2026-02-17 - B5 to B7 completion notes

- Supabase project creation could not be executed from this environment because Supabase CLI is not installed (`supabase: command not found`) and no authenticated dashboard session/credentials are available.
- Project credential placeholders were documented in `.env.example`:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `SUPABASE_PROJECT_REF`
- SQL setup was documented in `schema.sql` with all required tables and constraints:
  - `cities(id, city_name, year, base_min, base_max, rate)`
  - `salaries(id, employee_id, employee_name, month, salary_amount)`
  - `results(id, employee_name, avg_salary, contribution_base, company_fee)`
  - unique constraint `unique_city_year` on `(city_name, year)`
  - unique constraint `unique_emp_month` on `(employee_id, month)`
- IDs are defined as plain `INT PRIMARY KEY` (no auto-increment) to avoid conflict with imported Excel IDs.

## Manual setup steps to finish B5 in Supabase dashboard

1. Open `https://supabase.com/dashboard/projects` and create a new project.
2. Save the generated project URL (`https://<project-ref>.supabase.co`) and keys from Project Settings -> API.
3. Copy values into local `.env` based on `.env.example`.
4. Open SQL Editor in Supabase dashboard and run the full contents of `schema.sql`.
5. Verify constraints exist:
   - `unique_city_year` on `cities(city_name, year)`
   - `unique_emp_month` on `salaries(employee_id, month)`

## 2026-02-17 - C10 to C14 completion notes

- Installed import dependencies:
  - Added `xlsx` for server-side Excel parsing.
  - Added `@supabase/supabase-js` for typed browser/server Supabase clients used by route handlers.
- Implemented Excel parsing and mapping in `lib/excel/parser.ts`:
  - Supports workbook parsing for both `cities` and `salaries` sheets.
  - Normalizes header names by trimming and lowercasing.
  - Handles typo mapping `city_namte` -> `city_name`.
  - Enforces required-column validation and row-level numeric/text validation.
  - Normalizes `year` and `month` into text; month is digit-normalized and zero-padded up to 6 characters.
- Implemented server import endpoint in `app/api/import/route.ts`:
  - Accepts multipart uploads and supports either separate city/salary files or mixed workbooks.
  - Performs batch upserts with conflict keys:
    - `cities` on `city_name,year`
    - `salaries` on `employee_id,month`
  - Computes import statistics (`rowsProcessed`, `inserted`, `updated`) by checking existing conflict keys before each batch upsert.
  - Returns structured JSON success/error payloads and readable validation messages.
- Implemented `/upload` UI in `app/upload/page.tsx`:
  - Two Excel file inputs (`cities`, `salaries`) with file metadata display.
  - Import trigger button with progress feedback, status text, and disabled state while uploading.
  - Success panel with per-table import stats and error panel for failures.
- Updated Supabase DB types in `lib/supabase/types.ts`:
  - Corrected `cities.year` to `string` to match schema.
  - Added `Relationships: []` per table for better Supabase TypeScript inference.

- Verification performed:
  - Parser smoke test against sample files succeeded:
    - `cities.xlsx` parsed with city rows and normalized text `year`.
    - `salaries.xlsx` parsed with salary rows and normalized text `month`.
  - API JSON response check succeeded against local running app:
    - `POST /api/import` with both sample files returned JSON error payload when env vars were missing (`{"message":"Missing required environment variable: NEXT_PUBLIC_SUPABASE_URL"}`), confirming endpoint wiring and error formatting.
  - `npm run build` completed successfully with no TypeScript/build failures.

## 2026-02-17 - B8 to B9 completion notes

- Installed dependency `@supabase/supabase-js` and updated lockfile.
- Created `.env.local` with required Supabase variable keys:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `SUPABASE_PROJECT_REF`
- Implemented typed Supabase schema/types in `lib/supabase/types.ts` for:
  - `cities`
  - `salaries`
  - `results`
- Implemented browser client in `lib/supabase/client.ts`:
  - Uses only public env vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
  - Exports typed singleton client (`SupabaseClient<Database>`)
  - Performs env validation with clear runtime errors.
- Implemented server-only service role client in `lib/supabase/server.ts`:
  - Marked as server-only via `import "server-only"`
  - Uses `SUPABASE_SERVICE_ROLE_KEY` for privileged write paths
  - Throws if imported/executed in browser context
  - Exposes mutation error assertion helper wired to typed Supabase errors.
- Verification completed:
  - LSP diagnostics clean for changed files:
    - `lib/supabase/client.ts`
    - `lib/supabase/server.ts`
    - `lib/supabase/types.ts`
  - `npm run build` passed successfully.

## 2026-02-17 - E18 to E20 completion notes

- Implemented client-side results loading in `app/results/page.tsx` using the browser Supabase client from `lib/supabase/client.ts`.
- Added `results` table query on mount (`useEffect`) with ordered output and typed row handling for:
  - `employee_name`
  - `avg_salary`
  - `contribution_base`
  - `company_fee`
- Updated `/results` table UI to use existing shared styles (`app-table`, `app-th`, `app-td`) and responsive horizontal scrolling.
- Added required UX states:
  - Loading state with spinner and status text while query is in flight
  - Empty state message when no rows are returned
  - Error state message when Supabase query fails
- Added 2-decimal numeric formatting for salary/fee-related columns.

- Verification completed:
  - LSP diagnostics clean for changed file:
    - `app/results/page.tsx`
  - `npm run build` passed successfully.

## 2026-02-17 - E18 to E20 additional verification

- Verified `/results` route response after `npm run start -- --port 3050`:
  - HTTP status returned `200 OK`
  - Rendered HTML contains the table structure with classes `app-table`, `app-th`, and `app-td`
  - Initial loading state text (`Loading results...`) and spinner markup are present

## 2026-02-17 - D15 to D17 completion notes

- Implemented pure calculation logic in `lib/calculations/companyFee.ts`:
  - Added fixed MVP target city constant `TARGET_CITY = "佛山"`.
  - Added latest-year city-standard selection (`selectLatestCityStandard`) with MAX year rule.
  - Added year filtering + employee_id grouping + simple average month salary computation (`computeCompanyFeeRows`).
  - Added contribution base clamp + company fee calculation and explicit calculation error class.
  - Added validation failures for missing city standard and null `base_min/base_max/rate`.
- Implemented full server calculation endpoint in `app/api/calculate/route.ts`:
  - Reads Foshan city standards and selects latest year.
  - Reads salaries, computes results via pure module, and clears `results` before inserts.
  - Inserts calculated rows in batches and returns required success payload format:
    - `{ message: "Calculation completed", year, employeeCount }`
  - Returns `{ message }` on errors with `400` for calculation/data validation errors.
- Wired `/upload` calculation button in `app/upload/page.tsx`:
  - Enabled `执行计算并存储结果` button and connected `POST /api/calculate` call.
  - Added running/success/error UI states and result panel (`year`, `employeeCount`).
  - Prevents duplicate clicks while import or calculation is in progress.

- Verification completed:
  - LSP diagnostics clean for changed files:
    - `lib/calculations/companyFee.ts`
    - `app/api/calculate/route.ts`
    - `app/upload/page.tsx`
  - `npm run build` passed successfully.
  - Edge-case checks for pure calculation logic passed via Node assertions:
    - latest-year selection, year filtering, clamp lower/upper bounds, null standard error path.
- API smoke test via local dev server + `curl -X POST /api/calculate` returned expected JSON error format when env vars are missing:
  - `{"message":"Missing required environment variable: NEXT_PUBLIC_SUPABASE_URL"}`

## 2026-02-17 - F21 to F22 completion notes

- Added executable validation script `scripts/test-import.js` and npm command `npm run test:import`.
- Parser validation now includes real sample files:
  - `cities.xlsx` parsed successfully with city rows and normalized `year` values.
  - `salaries.xlsx` parsed successfully with salary rows and normalized `month` values.
- Added explicit typo/normalization assertions using a synthetic workbook:
  - Header alias mapping `city_namte ` -> `city_name`.
  - Year normalization removes trailing `.0`.
  - Month normalization removes trailing `.0`.
- Added edge-case assertions for calculation logic:
  - Salary below `base_min` clamps to `base_min`.
  - Salary above `base_max` clamps to `base_max`.
  - Salary within bounds keeps average salary.
  - Missing city standard throws `CalculationError`.
  - No salaries for selected year returns empty results.
- Completed page-load E2E verification with Playwright on local app:
  - `/`, `/upload`, `/results` all loaded successfully.
  - Screenshots captured at:
    - `docs/screenshots/home.png`
    - `docs/screenshots/upload.png`
    - `docs/screenshots/results.png`
- Replaced placeholder README with full project documentation including:
  - project description and tech stack
  - setup and environment variable instructions
  - Supabase setup and usage workflow
  - database schema details
  - known limitations

- Known limitations observed during F21/F22:
  - `/results` displays an error state when Supabase env vars are missing in runtime.
  - Month normalization enforces numeric text with minimum 6-digit padding; values longer than 6 digits are currently retained.

- Verification completed:
  - `npm run test:import` passed.
  - LSP diagnostics clean for changed code file: `scripts/test-import.js`.
  - `npm run build` passed.
