import * as XLSX from "xlsx";

export type CityImportRow = {
  id: number;
  city_name: string;
  year: string;
  rate: number;
  base_min: number;
  base_max: number;
};

export type SalaryImportRow = {
  id: number;
  employee_id: string;
  employee_name: string;
  month: string;
  salary_amount: number;
};

export type ParsedWorkbookData = {
  cities: CityImportRow[];
  salaries: SalaryImportRow[];
};

const CITY_REQUIRED_COLUMNS = [
  "id",
  "city_name",
  "year",
  "rate",
  "base_min",
  "base_max",
] as const;

const SALARY_REQUIRED_COLUMNS = [
  "id",
  "employee_id",
  "employee_name",
  "month",
  "salary_amount",
] as const;

const HEADER_ALIASES: Record<string, string> = {
  city_namte: "city_name",
};

function normalizeHeaderName(value: string): string {
  const trimmed = value.trim().toLowerCase();
  return HEADER_ALIASES[trimmed] ?? trimmed;
}

function normalizeRecordKeys(row: Record<string, unknown>): Record<string, unknown> {
  const output: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(row)) {
    output[normalizeHeaderName(key)] = value;
  }

  return output;
}

function asNumber(value: unknown, fieldName: string, rowNumber: number): number {
  const numericValue =
    typeof value === "number"
      ? value
      : Number(String(value ?? "").replaceAll(",", "").trim());

  if (!Number.isFinite(numericValue)) {
    throw new Error(`Row ${rowNumber}: invalid numeric value for ${fieldName}.`);
  }

  return numericValue;
}

function asText(value: unknown, fieldName: string, rowNumber: number): string {
  if (value === null || value === undefined) {
    throw new Error(`Row ${rowNumber}: missing value for ${fieldName}.`);
  }

  const textValue = String(value).trim();
  if (!textValue) {
    throw new Error(`Row ${rowNumber}: missing value for ${fieldName}.`);
  }

  return textValue;
}

function normalizeYear(value: unknown, rowNumber: number): string {
  const text = asText(value, "year", rowNumber);
  return text.replace(/\.0+$/, "");
}

function normalizeMonth(value: unknown, rowNumber: number): string {
  const text = asText(value, "month", rowNumber).replace(/\.0+$/, "");
  const digitsOnly = text.replace(/\D/g, "");

  if (digitsOnly.length === 0) {
    throw new Error(`Row ${rowNumber}: invalid month format.`);
  }

  return digitsOnly.length < 6 ? digitsOnly.padStart(6, "0") : digitsOnly;
}

function readRows(sheet: XLSX.WorkSheet): Record<string, unknown>[] {
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: null,
    raw: false,
  });
}

function ensureRequiredColumns(
  rows: Record<string, unknown>[],
  requiredColumns: readonly string[],
  datasetName: string,
) {
  if (rows.length === 0) {
    throw new Error(`${datasetName}: empty sheet.`);
  }

  const headers = Object.keys(rows[0]).map((header) => normalizeHeaderName(header));
  const missing = requiredColumns.filter((column) => !headers.includes(column));

  if (missing.length > 0) {
    throw new Error(`${datasetName}: missing required columns: ${missing.join(", ")}.`);
  }
}

function parseCitiesRows(rows: Record<string, unknown>[]): CityImportRow[] {
  ensureRequiredColumns(rows, CITY_REQUIRED_COLUMNS, "cities");

  return rows.map((rawRow, rowIndex) => {
    const row = normalizeRecordKeys(rawRow);
    const rowNumber = rowIndex + 2;

    return {
      id: asNumber(row.id, "id", rowNumber),
      city_name: asText(row.city_name, "city_name", rowNumber),
      year: normalizeYear(row.year, rowNumber),
      rate: asNumber(row.rate, "rate", rowNumber),
      base_min: asNumber(row.base_min, "base_min", rowNumber),
      base_max: asNumber(row.base_max, "base_max", rowNumber),
    };
  });
}

function parseSalaryRows(rows: Record<string, unknown>[]): SalaryImportRow[] {
  ensureRequiredColumns(rows, SALARY_REQUIRED_COLUMNS, "salaries");

  return rows.map((rawRow, rowIndex) => {
    const row = normalizeRecordKeys(rawRow);
    const rowNumber = rowIndex + 2;

    return {
      id: asNumber(row.id, "id", rowNumber),
      employee_id: asText(row.employee_id, "employee_id", rowNumber),
      employee_name: asText(row.employee_name, "employee_name", rowNumber),
      month: normalizeMonth(row.month, rowNumber),
      salary_amount: asNumber(row.salary_amount, "salary_amount", rowNumber),
    };
  });
}

export function parseWorkbook(buffer: Buffer): ParsedWorkbookData {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const parsed: ParsedWorkbookData = {
    cities: [],
    salaries: [],
  };

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) {
      continue;
    }

    const rows = readRows(sheet);
    if (rows.length === 0) {
      continue;
    }

    const normalizedSheetName = sheetName.trim().toLowerCase();
    const normalizedHeaders = Object.keys(rows[0]).map((header) =>
      normalizeHeaderName(header),
    );

    const looksLikeCities =
      normalizedSheetName === "cities" ||
      CITY_REQUIRED_COLUMNS.every((column) => normalizedHeaders.includes(column));
    const looksLikeSalaries =
      normalizedSheetName === "salaries" ||
      SALARY_REQUIRED_COLUMNS.every((column) => normalizedHeaders.includes(column));

    if (looksLikeCities) {
      parsed.cities.push(...parseCitiesRows(rows));
      continue;
    }

    if (looksLikeSalaries) {
      parsed.salaries.push(...parseSalaryRows(rows));
    }
  }

  if (parsed.cities.length === 0 && parsed.salaries.length === 0) {
    throw new Error("Workbook does not contain a valid cities or salaries sheet.");
  }

  return parsed;
}
