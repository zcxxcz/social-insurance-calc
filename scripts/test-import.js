const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const XLSX = require("xlsx");

async function main() {
  const rootDir = path.resolve(__dirname, "..");
  const parserModule = await import(
    pathToFileURL(path.join(rootDir, "lib/excel/parser.ts")).href,
  );
  const calcModule = await import(
    pathToFileURL(path.join(rootDir, "lib/calculations/companyFee.ts")).href,
  );
  const { parseWorkbook } = parserModule;
  const {
    CalculationError,
    computeCompanyFeeRows,
    selectLatestCityStandard,
  } = calcModule;

  const citiesPath = path.join(rootDir, "cities.xlsx");
  const salariesPath = path.join(rootDir, "salaries.xlsx");

  console.log("[F21] Testing parser with real sample files...");
  const citiesWorkbook = parseWorkbook(fs.readFileSync(citiesPath));
  assert.ok(citiesWorkbook.cities.length > 0, "cities.xlsx should parse city rows");
  assert.equal(citiesWorkbook.salaries.length, 0, "cities.xlsx should not parse salaries rows");
  assert.ok(
    citiesWorkbook.cities.every((row) => /^\d{4}$/.test(row.year)),
    "All city year values should normalize to 4-digit text",
  );

  const salariesWorkbook = parseWorkbook(fs.readFileSync(salariesPath));
  assert.equal(salariesWorkbook.cities.length, 0, "salaries.xlsx should not parse city rows");
  assert.ok(
    salariesWorkbook.salaries.length > 0,
    "salaries.xlsx should parse salary rows",
  );
  assert.ok(
    salariesWorkbook.salaries.every((row) => /^\d{6}$/.test(row.month)),
    "All salary month values in sample should normalize to 6-digit text",
  );

  console.log("[F21] Verifying header typo alias and year/month normalization...");
  const syntheticWorkbook = XLSX.utils.book_new();
  const syntheticCitiesSheet = XLSX.utils.json_to_sheet([
    {
      id: 999,
      "city_namte ": "佛山",
      year: "2024.0",
      rate: 0.2,
      base_min: 4000,
      base_max: 12000,
    },
  ]);
  XLSX.utils.book_append_sheet(syntheticWorkbook, syntheticCitiesSheet, "cities");

  const syntheticSalariesSheet = XLSX.utils.json_to_sheet([
    {
      id: 1,
      employee_id: "E001",
      employee_name: "Test User",
      month: "202401.0",
      salary_amount: 10000,
    },
  ]);
  XLSX.utils.book_append_sheet(syntheticWorkbook, syntheticSalariesSheet, "salaries");

  const syntheticBuffer = XLSX.write(syntheticWorkbook, {
    type: "buffer",
    bookType: "xlsx",
  });
  const syntheticParsed = parseWorkbook(syntheticBuffer);

  assert.equal(syntheticParsed.cities[0].city_name, "佛山", "city_namte alias should map to city_name");
  assert.equal(syntheticParsed.cities[0].year, "2024", "Year should normalize and drop trailing .0");
  assert.equal(syntheticParsed.salaries[0].month, "202401", "Month should normalize and drop trailing .0");

  console.log("[F22] Validating company fee edge cases...");
  const cityStandard = {
    year: "2024",
    base_min: 3000,
    base_max: 10000,
    rate: 0.1,
  };

  const edgeRows = computeCompanyFeeRows(
    [
      { employee_id: "LOW", employee_name: "Low Salary", month: "202401", salary_amount: 2000 },
      { employee_id: "HIGH", employee_name: "High Salary", month: "202401", salary_amount: 20000 },
      { employee_id: "MID", employee_name: "Mid Salary", month: "202401", salary_amount: 8000 },
    ],
    cityStandard,
  );

  const low = edgeRows.find((row) => row.employee_id === "LOW");
  const high = edgeRows.find((row) => row.employee_id === "HIGH");
  const mid = edgeRows.find((row) => row.employee_id === "MID");

  assert.equal(low?.contribution_base, 3000, "Salary below base_min should clamp to base_min");
  assert.equal(high?.contribution_base, 10000, "Salary above base_max should clamp to base_max");
  assert.equal(mid?.contribution_base, 8000, "Salary inside range should use avg salary");

  assert.throws(
    () => selectLatestCityStandard([], "佛山"),
    (error) => error instanceof CalculationError && error.message.includes("缺少城市标准数据"),
    "Missing city standard should throw CalculationError",
  );

  const noYearRows = computeCompanyFeeRows(
    [{ employee_id: "E009", employee_name: "No Year", month: "202301", salary_amount: 9000 }],
    cityStandard,
  );
  assert.equal(noYearRows.length, 0, "No salaries for selected year should return empty results");

  console.log("All parser and edge-case validations passed.");
}

main().catch((error) => {
  console.error("Validation failed:", error);
  process.exit(1);
});
