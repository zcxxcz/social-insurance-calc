export const TARGET_CITY = "佛山";

export type CityStandard = {
  city_name: string;
  year: string;
  base_min: number | null;
  base_max: number | null;
  rate: number | null;
};

export type SalaryRecord = {
  employee_id: string;
  employee_name: string;
  month: string;
  salary_amount: number;
};

export type CompanyFeeRow = {
  employee_id: string;
  employee_name: string;
  avg_salary: number;
  contribution_base: number;
  company_fee: number;
};

export class CalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CalculationError";
  }
}

function parseYear(value: string): number {
  const asNumber = Number.parseInt(value, 10);
  if (Number.isNaN(asNumber)) {
    return Number.NEGATIVE_INFINITY;
  }
  return asNumber;
}

export function selectLatestCityStandard(
  cityStandards: CityStandard[],
  cityName: string = TARGET_CITY,
): CityStandard {
  const options = cityStandards.filter((row) => row.city_name === cityName);
  if (options.length === 0) {
    throw new CalculationError("缺少城市标准数据");
  }

  const latest = options.reduce((currentMax, next) => {
    if (parseYear(next.year) > parseYear(currentMax.year)) {
      return next;
    }
    return currentMax;
  });

  if (latest.base_min == null || latest.base_max == null || latest.rate == null) {
    throw new CalculationError("城市标准数据不完整: base_min/base_max/rate 不能为空");
  }

  return latest;
}

export function clampContributionBase(
  avgSalary: number,
  baseMin: number,
  baseMax: number,
): number {
  if (avgSalary < baseMin) {
    return baseMin;
  }
  if (avgSalary > baseMax) {
    return baseMax;
  }
  return avgSalary;
}

export function computeCompanyFeeRows(
  salaries: SalaryRecord[],
  cityStandard: Pick<CityStandard, "year" | "base_min" | "base_max" | "rate">,
): CompanyFeeRow[] {
  const { year, base_min, base_max, rate } = cityStandard;

  if (base_min == null || base_max == null || rate == null) {
    throw new CalculationError("城市标准数据不完整: base_min/base_max/rate 不能为空");
  }

  const salaryByEmployee = new Map<
    string,
    {
      employee_name: string;
      total_salary: number;
      month_count: number;
    }
  >();

  for (const record of salaries) {
    if (record.month.slice(0, 4) !== year) {
      continue;
    }

    const current = salaryByEmployee.get(record.employee_id);
    if (!current) {
      salaryByEmployee.set(record.employee_id, {
        employee_name: record.employee_name,
        total_salary: record.salary_amount,
        month_count: 1,
      });
      continue;
    }

    current.total_salary += record.salary_amount;
    current.month_count += 1;
    if (!current.employee_name && record.employee_name) {
      current.employee_name = record.employee_name;
    }
  }

  const results: CompanyFeeRow[] = [];

  for (const [employee_id, stats] of salaryByEmployee.entries()) {
    if (stats.month_count === 0) {
      continue;
    }

    const avgSalary = stats.total_salary / stats.month_count;
    const contributionBase = clampContributionBase(avgSalary, base_min, base_max);

    results.push({
      employee_id,
      employee_name: stats.employee_name,
      avg_salary: avgSalary,
      contribution_base: contributionBase,
      company_fee: contributionBase * rate,
    });
  }

  return results;
}
