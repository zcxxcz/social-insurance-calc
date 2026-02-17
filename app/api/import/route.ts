import { NextRequest, NextResponse } from "next/server";

import {
  CityImportRow,
  ParsedWorkbookData,
  SalaryImportRow,
  parseWorkbook,
} from "@/lib/excel/parser";
import {
  assertServerMutation,
  createServerSupabaseClient,
} from "@/lib/supabase/server";

export const runtime = "nodejs";

const BATCH_SIZE = 500;

type ImportStats = {
  rowsProcessed: number;
  inserted: number;
  updated: number;
};

class ImportValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportValidationError";
  }
}

function chunkRows<T>(rows: T[], chunkSize: number): T[][] {
  const output: T[][] = [];
  for (let index = 0; index < rows.length; index += chunkSize) {
    output.push(rows.slice(index, index + chunkSize));
  }
  return output;
}

function cityKey(row: Pick<CityImportRow, "city_name" | "year">): string {
  return `${row.city_name}::${row.year}`;
}

function salaryKey(row: Pick<SalaryImportRow, "employee_id" | "month">): string {
  return `${row.employee_id}::${row.month}`;
}

async function fetchExistingCityKeys(batch: CityImportRow[]): Promise<Set<string>> {
  const supabase = createServerSupabaseClient();
  const cityNames = [...new Set(batch.map((row) => row.city_name))];
  const years = [...new Set(batch.map((row) => row.year))];

  const { data, error } = await supabase
    .from("cities")
    .select("city_name, year")
    .in("city_name", cityNames)
    .in("year", years);
  assertServerMutation(error, "query existing cities");

  return new Set((data ?? []).map((row) => cityKey(row)));
}

async function fetchExistingSalaryKeys(batch: SalaryImportRow[]): Promise<Set<string>> {
  const supabase = createServerSupabaseClient();
  const employeeIds = [...new Set(batch.map((row) => row.employee_id))];
  const months = [...new Set(batch.map((row) => row.month))];

  const { data, error } = await supabase
    .from("salaries")
    .select("employee_id, month")
    .in("employee_id", employeeIds)
    .in("month", months);
  assertServerMutation(error, "query existing salaries");

  return new Set((data ?? []).map((row) => salaryKey(row)));
}

async function upsertCities(rows: CityImportRow[]): Promise<ImportStats> {
  const supabase = createServerSupabaseClient();
  const stats: ImportStats = {
    rowsProcessed: rows.length,
    inserted: 0,
    updated: 0,
  };

  for (const batch of chunkRows(rows, BATCH_SIZE)) {
    const existingKeys = await fetchExistingCityKeys(batch);
    const updatedCount = batch.filter((row) => existingKeys.has(cityKey(row))).length;

    const { error } = await supabase
      .from("cities")
      .upsert(batch, { onConflict: "city_name,year" });
    assertServerMutation(error, "upsert cities");

    stats.updated += updatedCount;
    stats.inserted += batch.length - updatedCount;
  }

  return stats;
}

async function upsertSalaries(rows: SalaryImportRow[]): Promise<ImportStats> {
  const supabase = createServerSupabaseClient();
  const stats: ImportStats = {
    rowsProcessed: rows.length,
    inserted: 0,
    updated: 0,
  };

  for (const batch of chunkRows(rows, BATCH_SIZE)) {
    const existingKeys = await fetchExistingSalaryKeys(batch);
    const updatedCount = batch.filter((row) => existingKeys.has(salaryKey(row))).length;

    const { error } = await supabase
      .from("salaries")
      .upsert(batch, { onConflict: "employee_id,month" });
    assertServerMutation(error, "upsert salaries");

    stats.updated += updatedCount;
    stats.inserted += batch.length - updatedCount;
  }

  return stats;
}

function isCityField(fieldName: string): boolean {
  return ["cities", "city", "citiesfile", "cityfile"].includes(
    fieldName.toLowerCase(),
  );
}

function isSalaryField(fieldName: string): boolean {
  return ["salaries", "salary", "salariesfile", "salaryfile"].includes(
    fieldName.toLowerCase(),
  );
}

async function parseUploadPayload(formData: FormData): Promise<ParsedWorkbookData> {
  const parsed: ParsedWorkbookData = {
    cities: [],
    salaries: [],
  };

  for (const [fieldName, formValue] of formData.entries()) {
    if (!(formValue instanceof File) || formValue.size === 0) {
      continue;
    }

    const fileBuffer = Buffer.from(await formValue.arrayBuffer());
    const workbookData = parseWorkbook(fileBuffer);

    if (isCityField(fieldName)) {
      if (workbookData.cities.length === 0) {
        throw new ImportValidationError(
          `${formValue.name}: cities data not found in workbook.`,
        );
      }
      parsed.cities.push(...workbookData.cities);
      continue;
    }

    if (isSalaryField(fieldName)) {
      if (workbookData.salaries.length === 0) {
        throw new ImportValidationError(
          `${formValue.name}: salaries data not found in workbook.`,
        );
      }
      parsed.salaries.push(...workbookData.salaries);
      continue;
    }

    parsed.cities.push(...workbookData.cities);
    parsed.salaries.push(...workbookData.salaries);
  }

  if (parsed.cities.length === 0 && parsed.salaries.length === 0) {
    throw new ImportValidationError(
      "No valid Excel files provided. Upload cities.xlsx, salaries.xlsx, or a workbook containing cities/salaries sheets.",
    );
  }

  return parsed;
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const parsed = await parseUploadPayload(formData);
    const cityStats = await upsertCities(parsed.cities);
    const salaryStats = await upsertSalaries(parsed.salaries);

    return NextResponse.json({
      message: "Import completed.",
      cities: cityStats,
      salaries: salaryStats,
      totalRowsProcessed: cityStats.rowsProcessed + salaryStats.rowsProcessed,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Import failed.";
    const status = error instanceof ImportValidationError ? 400 : 500;

    return NextResponse.json(
      {
        message,
      },
      { status },
    );
  }
}
