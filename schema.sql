BEGIN;

CREATE TABLE IF NOT EXISTS cities (
  id INT PRIMARY KEY,
  city_name TEXT NOT NULL,
  year TEXT NOT NULL,
  base_min INT NOT NULL,
  base_max INT NOT NULL,
  rate DOUBLE PRECISION NOT NULL
);

CREATE TABLE IF NOT EXISTS salaries (
  id INT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  employee_name TEXT NOT NULL,
  month TEXT NOT NULL,
  salary_amount INT NOT NULL
);

CREATE TABLE IF NOT EXISTS results (
  id INT PRIMARY KEY,
  employee_name TEXT NOT NULL,
  avg_salary DOUBLE PRECISION NOT NULL,
  contribution_base DOUBLE PRECISION NOT NULL,
  company_fee DOUBLE PRECISION NOT NULL
);

ALTER TABLE cities
  ADD CONSTRAINT unique_city_year UNIQUE (city_name, year);

ALTER TABLE salaries
  ADD CONSTRAINT unique_emp_month UNIQUE (employee_id, month);

CREATE INDEX IF NOT EXISTS idx_cities_city_year ON cities (city_name, year);
CREATE INDEX IF NOT EXISTS idx_salaries_emp_month ON salaries (employee_id, month);

COMMIT;
