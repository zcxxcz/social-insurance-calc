"use client";

import { useEffect, useState } from "react";

import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/types";

type ResultRow = Pick<
  Database["public"]["Tables"]["results"]["Row"],
  "employee_name" | "avg_salary" | "contribution_base" | "company_fee"
>;

const headers = [
  "employee_name",
  "avg_salary",
  "contribution_base",
  "company_fee",
] as const;

function formatAmount(value: number): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function ResultsPage() {
  const [rows, setRows] = useState<ResultRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadResults() {
      setIsLoading(true);
      setErrorMessage("");

      try {
        const supabase = createBrowserSupabaseClient();
        const { data, error } = await supabase
          .from("results")
          .select("employee_name,avg_salary,contribution_base,company_fee")
          .order("employee_name", { ascending: true });

        if (error) {
          throw new Error(error.message);
        }

        if (!isMounted) {
          return;
        }

        setRows(data ?? []);
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setRows([]);
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Failed to load results. Please try again.",
        );
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadResults();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <main className="app-container py-10 sm:py-14">
      <section className="app-card">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-app-slate">
              Results
            </p>
            <h1 className="mt-2 text-3xl font-semibold">计算结果</h1>
          </div>
          <p className="text-sm text-app-slate">
            {isLoading ? "Loading latest result snapshot..." : `${rows.length} records`}
          </p>
        </div>

        <div className="mt-7 overflow-x-auto">
          <table className="app-table min-w-[640px]">
            <thead>
              <tr>
                {headers.map((header) => (
                  <th key={header} className="app-th">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td className="app-td" colSpan={4}>
                    <div className="flex items-center gap-2 text-app-slate" aria-live="polite">
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-app-line border-t-app-accent" />
                      Loading results...
                    </div>
                  </td>
                </tr>
              ) : null}

              {!isLoading && errorMessage ? (
                <tr>
                  <td className="app-td text-red-700" colSpan={4}>
                    Failed to fetch results: {errorMessage}
                  </td>
                </tr>
              ) : null}

              {!isLoading && !errorMessage && rows.length === 0 ? (
                <tr>
                  <td className="app-td text-app-slate" colSpan={4}>
                    No results yet. Run the calculation from the upload page.
                  </td>
                </tr>
              ) : null}

              {!isLoading && !errorMessage
                ? rows.map((row, index) => (
                    <tr key={`${row.employee_name}-${index}`}>
                      <td className="app-td font-medium">{row.employee_name}</td>
                      <td className="app-td">{formatAmount(row.avg_salary)}</td>
                      <td className="app-td">{formatAmount(row.contribution_base)}</td>
                      <td className="app-td">{formatAmount(row.company_fee)}</td>
                    </tr>
                  ))
                : null}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
