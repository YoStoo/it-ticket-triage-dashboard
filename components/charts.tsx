"use client";

import { CATEGORIES, PRIORITIES, TEAMS } from "@/lib/types";
import type { Ticket } from "@/lib/types";

const PRIORITY_COLOR: Record<string, string> = {
  Critical: "var(--priority-critical)",
  High: "var(--priority-high)",
  Medium: "var(--priority-medium)",
  Low: "var(--priority-low)",
};

function BarList({
  rows,
}: {
  rows: Array<{ label: string; value: number; color?: string }>;
}) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <ul className="space-y-2.5">
      {rows.map((row) => (
        <li key={row.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="text-ink">{row.label}</span>
            <span className="font-mono text-xs text-muted">{row.value}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[var(--track)]">
            <div
              className="h-full rounded-full"
              style={{
                width: `${(row.value / max) * 100}%`,
                background: row.color ?? "var(--bar)",
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Charts({ tickets }: { tickets: Ticket[] }) {
  const byCategory = CATEGORIES.map((label) => ({
    label,
    value: tickets.filter((ticket) => ticket.category === label).length,
  }));
  const byPriority = PRIORITIES.map((label) => ({
    label,
    value: tickets.filter((ticket) => ticket.priority === label).length,
    color: PRIORITY_COLOR[label],
  }));
  const byTeam = TEAMS.map((label) => ({
    label,
    value: tickets.filter((ticket) => ticket.assignedTeam === label).length,
    color: "var(--team-bar)",
  }));

  const total = Math.max(1, tickets.length);
  const slices = byPriority
    .filter((row) => row.value > 0)
    .reduce<Array<(typeof byPriority)[number] & { start: number; portion: number }>>(
      (acc, row) => {
        const start = acc.reduce((sum, item) => sum + item.portion, 0);
        const portion = row.value / total;
        return [...acc, { ...row, start, portion }];
      },
      [],
    );

  const gradient =
    slices.length === 0
      ? "var(--track)"
      : `conic-gradient(${slices
          .map(
            (slice) =>
              `${slice.color} ${slice.start * 360}deg ${(slice.start + slice.portion) * 360}deg`,
          )
          .join(", ")})`;

  return (
    <section className="grid gap-4 lg:grid-cols-3">
      <article className="rounded-2xl border border-line bg-card p-4 shadow-[0_1px_0_var(--shadow)]">
        <h2 className="text-sm font-semibold tracking-wide text-pine-deep">
          Tickets by category
        </h2>
        <p className="mt-1 mb-4 text-sm text-muted">Where the queue is landing.</p>
        <BarList rows={byCategory} />
      </article>

      <article className="rounded-2xl border border-line bg-card p-4 shadow-[0_1px_0_var(--shadow)]">
        <h2 className="text-sm font-semibold tracking-wide text-pine-deep">
          Priority distribution
        </h2>
        <p className="mt-1 mb-4 text-sm text-muted">Critical work stays visible.</p>
        <div className="flex items-center gap-5">
          <div
            className="relative h-32 w-32 shrink-0 rounded-full"
            style={{ background: gradient }}
            aria-hidden="true"
          >
            <div className="absolute inset-5 flex flex-col items-center justify-center rounded-full bg-card">
              <span className="font-mono text-xl">{tickets.length}</span>
              <span className="text-[11px] uppercase tracking-wide text-muted">
                tickets
              </span>
            </div>
          </div>
          <ul className="space-y-2 text-sm">
            {byPriority.map((row) => (
              <li key={row.label} className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: row.color }}
                />
                <span>{row.label}</span>
                <span className="font-mono text-xs text-muted">{row.value}</span>
              </li>
            ))}
          </ul>
        </div>
      </article>

      <article className="rounded-2xl border border-line bg-card p-4 shadow-[0_1px_0_var(--shadow)]">
        <h2 className="text-sm font-semibold tracking-wide text-pine-deep">
          Team workload
        </h2>
        <p className="mt-1 mb-4 text-sm text-muted">Who owns the next response.</p>
        <BarList rows={byTeam} />
      </article>
    </section>
  );
}
