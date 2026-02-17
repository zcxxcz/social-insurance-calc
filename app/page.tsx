import Link from "next/link";

export default function Home() {
  return (
    <main className="app-container py-10 sm:py-14">
      <section className="app-card relative overflow-hidden">
        <div className="absolute -top-16 right-0 h-44 w-44 rounded-full bg-app-accent/15 blur-2xl" />
        <p className="font-mono text-xs uppercase tracking-[0.24em] text-app-slate">
          Social Insurance MVP
        </p>
        <h1 className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl">
          五险一金计算器
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-app-slate sm:text-base">
          Upload city standards and salary sheets, run one-click contribution
          calculations, and review computed company fees with a clean admin
          workflow.
        </p>
      </section>

      <section className="mt-8 grid gap-5 md:grid-cols-5">
        <article className="app-card md:col-span-3">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-app-slate">
            Data Pipeline
          </p>
          <h2 className="mt-2 text-2xl font-semibold">数据上传</h2>
          <p className="mt-4 text-sm leading-7 text-app-slate">
            Import <span className="font-mono">cities.xlsx</span> and{" "}
            <span className="font-mono">salaries.xlsx</span>, validate fields,
            then stage data for calculation.
          </p>
          <div className="mt-6">
            <Link href="/upload" className="app-button-primary">
              Open Upload Workspace
            </Link>
          </div>
        </article>

        <article className="app-card md:col-span-2">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-app-slate">
            Result Lens
          </p>
          <h2 className="mt-2 text-2xl font-semibold">结果查询</h2>
          <p className="mt-4 text-sm leading-7 text-app-slate">
            Inspect the latest calculated records with tabular fields aligned for
            audit and reconciliation.
          </p>
          <div className="mt-6">
            <Link href="/results" className="app-button-secondary">
              View Results Table
            </Link>
          </div>
        </article>
      </section>
    </main>
  );
}
