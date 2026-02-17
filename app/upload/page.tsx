"use client";

import { ChangeEvent, useMemo, useState } from "react";

type UploadStatus = "idle" | "uploading" | "success" | "error";
type CalculationStatus = "idle" | "running" | "success" | "error";

type UploadStats = {
  rowsProcessed: number;
  inserted: number;
  updated: number;
};

type UploadResponse = {
  message: string;
  cities: UploadStats;
  salaries: UploadStats;
  totalRowsProcessed: number;
};

type CalculationResponse = {
  message: string;
  year: string;
  employeeCount: number;
};

function formatFileName(file: File | null): string {
  if (!file) {
    return "No file selected";
  }

  return `${file.name} (${Math.ceil(file.size / 1024)} KB)`;
}

export default function UploadPage() {
  const [citiesFile, setCitiesFile] = useState<File | null>(null);
  const [salariesFile, setSalariesFile] = useState<File | null>(null);
  const [status, setStatus] = useState<UploadStatus>("idle");
  const [calculationStatus, setCalculationStatus] =
    useState<CalculationStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  const [result, setResult] = useState<UploadResponse | null>(null);
  const [calculationError, setCalculationError] = useState("");
  const [calculationResult, setCalculationResult] =
    useState<CalculationResponse | null>(null);

  const statusLabel = useMemo(() => {
    if (status === "uploading") {
      return "Uploading and importing...";
    }
    if (status === "success") {
      return "Import completed successfully.";
    }
    if (status === "error") {
      return "Import failed.";
    }
    return "Waiting for files.";
  }, [status]);

  function onCitiesChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setCitiesFile(file);
  }

  function onSalariesChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setSalariesFile(file);
  }

  async function handleImport() {
    if (!citiesFile && !salariesFile) {
      setStatus("error");
      setErrorMessage("Please choose at least one Excel file before importing.");
      return;
    }

    const formData = new FormData();
    if (citiesFile) {
      formData.append("cities", citiesFile);
    }
    if (salariesFile) {
      formData.append("salaries", salariesFile);
    }

    setStatus("uploading");
    setErrorMessage("");
    setResult(null);
    setProgress(10);

    try {
      const response = await fetch("/api/import", {
        method: "POST",
        body: formData,
      });
      setProgress(65);

      const payload = (await response.json()) as Partial<UploadResponse> & {
        message?: string;
      };

      if (!response.ok) {
        throw new Error(payload.message ?? "Upload request failed.");
      }

      setResult(payload as UploadResponse);
      setProgress(100);
      setStatus("success");
    } catch (error) {
      setProgress(0);
      setStatus("error");
      setErrorMessage(
        error instanceof Error ? error.message : "Unexpected error during import.",
      );
    }
  }

  async function handleCalculate() {
    setCalculationStatus("running");
    setCalculationError("");
    setCalculationResult(null);

    try {
      const response = await fetch("/api/calculate", {
        method: "POST",
      });

      const payload = (await response.json()) as Partial<CalculationResponse> & {
        message?: string;
      };

      if (!response.ok) {
        throw new Error(payload.message ?? "Calculation request failed.");
      }

      setCalculationResult(payload as CalculationResponse);
      setCalculationStatus("success");
    } catch (error) {
      setCalculationStatus("error");
      setCalculationError(
        error instanceof Error
          ? error.message
          : "Unexpected error during calculation.",
      );
    }
  }

  return (
    <main className="app-container py-10 sm:py-14">
      <section className="app-card">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-app-slate">
          Upload Workspace
        </p>
        <h1 className="mt-3 text-3xl font-semibold">上传与计算</h1>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-app-slate">
          Import city and salary spreadsheets into Supabase using server-side
          parsing and validation.
        </p>

        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          <label className="block rounded-xl border border-app-line bg-white/80 p-4">
            <span className="font-medium">Cities File (cities.xlsx)</span>
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={onCitiesChange}
              className="mt-3 block w-full text-sm"
            />
            <p className="mt-2 font-mono text-xs text-app-slate">
              {formatFileName(citiesFile)}
            </p>
          </label>

          <label className="block rounded-xl border border-app-line bg-white/80 p-4">
            <span className="font-medium">Salaries File (salaries.xlsx)</span>
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={onSalariesChange}
              className="mt-3 block w-full text-sm"
            />
            <p className="mt-2 font-mono text-xs text-app-slate">
              {formatFileName(salariesFile)}
            </p>
          </label>
        </div>

        <div className="mt-6">
          <p className="text-sm text-app-slate">{statusLabel}</p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-app-line/70">
            <div
              className="h-full rounded-full bg-app-accent transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <button
            type="button"
            className="app-button-primary w-full disabled:cursor-not-allowed disabled:opacity-50"
            onClick={handleImport}
            disabled={status === "uploading"}
          >
            {status === "uploading" ? "导入中..." : "上传数据"}
          </button>
          <button
            type="button"
            className="app-button-secondary w-full disabled:cursor-not-allowed disabled:opacity-50"
            onClick={handleCalculate}
            disabled={status === "uploading" || calculationStatus === "running"}
          >
            {calculationStatus === "running"
              ? "计算中..."
              : "执行计算并存储结果"}
          </button>
        </div>

        {calculationError ? (
          <div className="mt-6 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
            {calculationError}
          </div>
        ) : null}

        {calculationResult ? (
          <div className="mt-6 rounded-xl border border-blue-300 bg-blue-50 px-4 py-3 text-sm text-blue-900">
            <p className="font-semibold">{calculationResult.message}</p>
            <p className="mt-1">Year: {calculationResult.year}</p>
            <p className="mt-1">Employees calculated: {calculationResult.employeeCount}</p>
          </div>
        ) : null}

        {errorMessage ? (
          <div className="mt-6 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMessage}
          </div>
        ) : null}

        {result ? (
          <div className="mt-6 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <p className="font-semibold">{result.message}</p>
            <p className="mt-1">Total rows processed: {result.totalRowsProcessed}</p>
            <p className="mt-2 font-mono text-xs">
              cities: processed={result.cities.rowsProcessed}, inserted=
              {result.cities.inserted}, updated={result.cities.updated}
            </p>
            <p className="font-mono text-xs">
              salaries: processed={result.salaries.rowsProcessed}, inserted=
              {result.salaries.inserted}, updated={result.salaries.updated}
            </p>
          </div>
        ) : null}
      </section>
    </main>
  );
}
