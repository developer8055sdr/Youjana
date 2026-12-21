"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { ArrowRight, Plus, Upload } from "lucide-react";
import { api } from "@/convex/_generated/api";

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div
            key={idx}
            className="h-[88px] animate-pulse rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-4"
          >
            <div className="h-3 w-20 rounded bg-[var(--bg-subtle)]" />
            <div className="mt-3 h-7 w-12 rounded bg-[var(--bg-subtle)]" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {Array.from({ length: 2 }).map((_, idx) => (
          <div
            key={idx}
            className="h-[172px] animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5"
          >
            <div className="flex items-center justify-between">
              <div className="h-3 w-20 rounded bg-[var(--bg-subtle)]" />
              <div className="h-5 w-16 rounded-full bg-[var(--bg-subtle)]" />
            </div>
            <div className="mt-4 h-5 w-36 rounded bg-[var(--bg-subtle)]" />
            <div className="mt-3 h-4 w-full rounded bg-[var(--bg-subtle)]" />
            <div className="mt-2 h-4 w-2/3 rounded bg-[var(--bg-subtle)]" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function DashboardView() {
  const stats = useQuery(api.villagers.getDashboardStats);

  if (stats === undefined) {
    return <DashboardSkeleton />;
  }

  const totalRecords = stats?.totalRecords ?? 0;
  const myVillagers = stats?.myVillagers ?? 0;
  const otherVillagers = stats?.otherVillagers ?? 0;
  const completed = stats?.completed ?? 0;
  const pending = stats?.pending ?? 0;
  const disabled = stats?.disabled ?? 0;

  const isCompletelyEmpty = totalRecords === 0 && disabled === 0;

  return (
    <div className="space-y-6">
      {/* 5 Live Statistics Cards */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
        <article className="flex flex-col gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-4 shadow-[var(--shadow-xs)]">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            Total Records
          </span>
          <strong className="text-2xl font-bold leading-tight tracking-tight text-[var(--text-primary)]">
            {totalRecords}
          </strong>
        </article>

        <article className="flex flex-col gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-4 shadow-[var(--shadow-xs)]">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            My Villagers
          </span>
          <strong className="text-2xl font-bold leading-tight tracking-tight text-[var(--text-primary)]">
            {myVillagers}
          </strong>
        </article>

        <article className="flex flex-col gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-4 shadow-[var(--shadow-xs)]">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            Other Villagers
          </span>
          <strong className="text-2xl font-bold leading-tight tracking-tight text-[var(--text-primary)]">
            {otherVillagers}
          </strong>
        </article>

        <article className="flex flex-col gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-4 shadow-[var(--shadow-xs)]">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            Completed
          </span>
          <strong className="text-2xl font-bold leading-tight tracking-tight text-[var(--success)]">
            {completed}
          </strong>
        </article>

        <article className="col-span-2 flex flex-col gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-4 shadow-[var(--shadow-xs)] sm:col-span-1">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            Pending
          </span>
          <strong className="text-2xl font-bold leading-tight tracking-tight text-[var(--warning)]">
            {pending}
          </strong>
        </article>
      </div>

      {/* Collection Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Link
          href="/my-villagers"
          className="group flex flex-col gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 text-left shadow-[var(--shadow-xs)] transition hover:-translate-y-0.5 hover:border-[var(--accent)] hover:shadow-[var(--shadow-sm)]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
              Collection
            </span>
            <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
              {myVillagers} {myVillagers === 1 ? "record" : "records"}
            </span>
          </div>
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            My Villagers
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Wife &amp; Husband identity, Aadhaar, Voter ID, Mobile, Part Number,
            and Serial Number.
          </p>
          <span className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent)]">
            <span>Open collection</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>

        <Link
          href="/other-villagers"
          className="group flex flex-col gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 text-left shadow-[var(--shadow-xs)] transition hover:-translate-y-0.5 hover:border-[var(--accent)] hover:shadow-[var(--shadow-sm)]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
              Collection
            </span>
            <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
              {otherVillagers} {otherVillagers === 1 ? "record" : "records"}
            </span>
          </div>
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            Other Villagers
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Wife &amp; Husband details with Part &amp; Serial Numbers plus
            District, Tehsil, Block, Panchayat &amp; Village.
          </p>
          <span className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent)]">
            <span>Open collection</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      </div>

      {/* Empty State Helper (Only shown when user has 0 records) */}
      {isCompletelyEmpty && (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-8 text-center">
          <p className="text-base font-semibold text-[var(--text-primary)]">
            Your FamilyDesk workspace is ready
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--text-muted)]">
            Add your first villager record or import an existing JSON backup
            from Settings.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <Link
              href="/my-villagers?add=1"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-white transition hover:bg-[var(--accent-hover)]"
            >
              <Plus className="h-4 w-4" />
              <span>Add First Record</span>
            </Link>
            <Link
              href="/settings"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] px-4 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
            >
              <Upload className="h-4 w-4" />
              <span>Import JSON</span>
            </Link>
          </div>
        </div>
      )}

      {/* Subtle Disabled Records Indicator */}
      {disabled > 0 && (
        <p className="text-xs text-[var(--text-muted)]">
          {disabled} disabled {disabled === 1 ? "record is" : "records are"}{" "}
          hidden from active counts. You can view or re-enable them inside each
          collection.
        </p>
      )}
    </div>
  );
}