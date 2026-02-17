import { NextResponse } from "next/server";

import {
  CalculationError,
  TARGET_CITY,
  computeCompanyFeeRows,
  selectLatestCityStandard,
} from "@/lib/calculations/companyFee";
import {
  assertServerMutation,
  createServerSupabaseClient,
} from "@/lib/supabase/server";

export const runtime = "nodejs";

const INSERT_BATCH_SIZE = 500;

function chunkRows<T>(rows: T[], chunkSize: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < rows.length; i += chunkSize) {
    chunks.push(rows.slice(i, i + chunkSize));
  }
  return chunks;
}

export async function POST() {
  try {
    const supabase = createServerSupabaseClient();

    const { data: cityRows, error: cityError } = await supabase
      .from("cities")
      .select("city_name, year, base_min, base_max, rate")
      .eq("city_name", TARGET_CITY);
    assertServerMutation(cityError, "query city standards");

    const selectedCity = selectLatestCityStandard(cityRows ?? []);

    const { data: salaryRows, error: salaryError } = await supabase
      .from("salaries")
      .select("employee_id, employee_name, month, salary_amount");
    assertServerMutation(salaryError, "query salaries");

    const calculatedRows = computeCompanyFeeRows(salaryRows ?? [], selectedCity);

    const { error: clearError } = await supabase
      .from("results")
      .delete()
      .not("id", "is", null);
    assertServerMutation(clearError, "truncate results");

    if (calculatedRows.length > 0) {
      const rowsForInsert = calculatedRows.map((row, index) => ({
        id: index + 1,
        employee_name: row.employee_name,
        avg_salary: row.avg_salary,
        contribution_base: row.contribution_base,
        company_fee: row.company_fee,
      }));

      for (const batch of chunkRows(rowsForInsert, INSERT_BATCH_SIZE)) {
        const { error: insertError } = await supabase.from("results").insert(batch);
        assertServerMutation(insertError, "insert calculated results");
      }
    }

    return NextResponse.json({
      message: "Calculation completed",
      year: selectedCity.year,
      employeeCount: calculatedRows.length,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Calculation failed";
    const status = error instanceof CalculationError ? 400 : 500;

    return NextResponse.json({ message }, { status });
  }
}
