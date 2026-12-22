"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Charts } from "@/components/charts";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  applyTriage,
  draftToRaw,
  nextTicketId,
  smartTriage,
  triageSeed,
} from "@/lib/classifier";
import { formatMinutesSaved, PRIORITY_RANK } from "@/lib/catalog";
import { downloadText, draftsFromCsv, ticketsToCsv } from "@/lib/csv";
import { QUICK_EXAMPLES, SEED_TICKETS } from "@/lib/seed";
import {
  CATEGORIES,
  PRIORITIES,
  STATUSES,
  TEAMS,
} from "@/lib/types";
import type {
  Category,
  LlmProvider,
  LlmSettings,
  LlmStatus,
  Priority,
  Status,
  Team,
  Ticket,
  TicketDraft,
  TriageMode,
  TriageResult,
} from "@/lib/types";

const STORAGE_KEY = "ticket-triage.queue.v1";
const SETTINGS_KEY = "ticket-triage.llm.v1";

const EMPTY_DRAFT: TicketDraft = {
  title: "",
  description: "",
  requester: "",
  department: "",
};

const EMPTY_SETTINGS: LlmSettings = {
  provider: "openai",
  model: "",
  apiKey: "",
  baseUrl: "",
};

const TRIAGE_STEPS = [
  "Reading the ticket",
  "Scoring category signals",
  "Setting priority and SLA",
  "Routing to a team",
  "Drafting the first response",
];

function priorityClass(priority: Priority): string {
  if (priority === "Critical") return "badge badge-critical";
  if (priority === "High") return "badge badge-high";
  if (priority === "Medium") return "badge badge-medium";
  return "badge badge-low";
}

function statusClass(status: Status): string {
  if (status === "Resolved") return "badge badge-low";
  if (status === "In Progress") return "badge badge-progress";
  if (status === "Waiting") return "badge badge-medium";
  return "badge badge-neutral";
}

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function loadStoredTickets(): Ticket[] | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Ticket[];
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function Dashboard() {
  const [tickets, setTickets] = useState<Ticket[]>(() => triageSeed(SEED_TICKETS));
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"All" | Category>("All");
  const [priority, setPriority] = useState<"All" | Priority>("All");
  const [status, setStatus] = useState<"All" | Status>("All");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panel, setPanel] = useState<"new" | "csv" | "settings" | null>(null);
  const [draft, setDraft] = useState<TicketDraft>(EMPTY_DRAFT);
  const [mode, setMode] = useState<TriageMode>("smart");
  const [settings, setSettings] = useState<LlmSettings>(EMPTY_SETTINGS);
  const [llmStatus, setLlmStatus] = useState<LlmStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [preview, setPreview] = useState<Ticket | null>(null);
  const [csvError, setCsvError] = useState("");
  const [csvName, setCsvName] = useState("");
  const [csvDrafts, setCsvDrafts] = useState<TicketDraft[]>([]);
  const [batchProgress, setBatchProgress] = useState("");
  const [toast, setToast] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const stored = loadStoredTickets();
      if (stored) setTickets(stored);
      try {
        const raw = sessionStorage.getItem(SETTINGS_KEY);
        if (raw) setSettings({ ...EMPTY_SETTINGS, ...(JSON.parse(raw) as LlmSettings) });
      } catch {
        // Ignore a broken session snapshot and keep the defaults.
      }
      setReady(true);
    });

    fetch("/api/llm-status")
      .then((response) => response.json())
      .then((data: LlmStatus) => setLlmStatus(data))
      .catch(() => setLlmStatus(null));

    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets));
  }, [ready, tickets]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSelectedId(null);
        setPanel(null);
        setPreview(null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return tickets
      .filter((ticket) => {
        if (category !== "All" && ticket.category !== category) return false;
        if (priority !== "All" && ticket.priority !== priority) return false;
        if (status !== "All" && ticket.status !== status) return false;
        if (!needle) return true;
        const haystack = [
          ticket.id,
          ticket.title,
          ticket.description,
          ticket.requester,
          ticket.department,
          ticket.category,
          ticket.assignedTeam,
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(needle);
      })
      .sort((a, b) => {
        const priorityDelta = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        if (priorityDelta !== 0) return priorityDelta;
        return b.submittedAt.localeCompare(a.submittedAt);
      });
  }, [tickets, query, category, priority, status]);

  const selected = tickets.find((ticket) => ticket.id === selectedId) ?? null;
  const criticalHigh = tickets.filter(
    (ticket) => ticket.priority === "Critical" || ticket.priority === "High",
  ).length;
  const autoTriaged = tickets.filter(
    (ticket) => ticket.category && ticket.priority && ticket.firstResponse,
  ).length;
  const autoPct =
    tickets.length === 0 ? 0 : Math.round((autoTriaged / tickets.length) * 100);

  async function runTriage(
    ticketDraft: TicketDraft,
    id: string,
  ): Promise<{ result: TriageResult; fallbackNote?: string }> {
    const raw = draftToRaw(ticketDraft, id);
    if (mode === "smart") {
      return { result: smartTriage(raw) };
    }

    const response = await fetch("/api/triage", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        mode: "llm",
        id,
        ticket: ticketDraft,
        settings,
      }),
    });
    const data = (await response.json()) as {
      result?: TriageResult;
      fallbackNote?: string;
      error?: string;
    };
    if (!response.ok || !data.result) {
      return {
        result: smartTriage(raw),
        fallbackNote: data.error || "Live triage failed, so Smart Triage was used.",
      };
    }
    return { result: data.result, fallbackNote: data.fallbackNote };
  }

  async function animateSteps() {
    for (let index = 0; index < TRIAGE_STEPS.length; index += 1) {
      setStep(index);
      await new Promise((resolve) => window.setTimeout(resolve, 220));
    }
  }

  async function submitDraft(ticketDraft: TicketDraft) {
    if (ticketDraft.title.trim().length < 3 || ticketDraft.description.trim().length < 8) {
      setToast("Add a short title and a fuller description.");
      return;
    }

    setBusy(true);
    setPreview(null);
    setStep(0);
    const id = nextTicketId(tickets);
    const animation = animateSteps();
    try {
      const outcome = await runTriage(ticketDraft, id);
      await animation;
      const ticket = applyTriage(draftToRaw(ticketDraft, id), outcome.result);
      if (outcome.fallbackNote) ticket.fallbackNote = outcome.fallbackNote;
      setTickets((current) => [ticket, ...current]);
      setPreview(ticket);
      setDraft(EMPTY_DRAFT);
      setToast(
        outcome.fallbackNote
          ? outcome.fallbackNote
          : `${ticket.id} sorted as ${ticket.priority} ${ticket.category}.`,
      );
    } catch {
      await animation;
      setToast("The ticket could not be sorted. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function importBatch() {
    if (csvDrafts.length === 0) return;
    setBusy(true);
    const created: Ticket[] = [];
    let working = [...tickets];
    try {
      for (let index = 0; index < csvDrafts.length; index += 1) {
        const item = csvDrafts[index];
        setBatchProgress(`Sorting ${index + 1} of ${csvDrafts.length}`);
        const id = nextTicketId(working);
        const outcome = await runTriage(item, id);
        const ticket = applyTriage(draftToRaw(item, id), outcome.result);
        if (outcome.fallbackNote) ticket.fallbackNote = outcome.fallbackNote;
        created.push(ticket);
        working = [ticket, ...working];
      }
      setTickets(working);
      setPanel(null);
      setCsvDrafts([]);
      setCsvName("");
      setToast(`Sorted ${created.length} imported tickets.`);
    } catch {
      setToast("Batch sorting stopped before every row finished.");
    } finally {
      setBusy(false);
      setBatchProgress("");
    }
  }

  function updateTicket(id: string, patch: Partial<Ticket>) {
    setTickets((current) =>
      current.map((ticket) => (ticket.id === id ? { ...ticket, ...patch } : ticket)),
    );
  }

  function resetQueue() {
    const fresh = triageSeed(SEED_TICKETS);
    setTickets(fresh);
    setSelectedId(null);
    setQuery("");
    setCategory("All");
    setPriority("All");
    setStatus("All");
    setToast("Sample queue restored.");
  }

  function exportCsv() {
    downloadText(
      "triaged-tickets.csv",
      ticketsToCsv(tickets),
      "text/csv;charset=utf-8",
    );
    setToast("Exported triaged tickets.");
  }

  async function onCsvFile(file: File | undefined) {
    setCsvError("");
    setCsvDrafts([]);
    setCsvName(file?.name ?? "");
    if (!file) return;
    if (file.size > 400_000) {
      setCsvError("Choose a CSV smaller than 400 KB.");
      return;
    }
    const text = await file.text();
    const parsed = draftsFromCsv(text);
    if (parsed.error) {
      setCsvError(parsed.error);
      return;
    }
    setCsvDrafts(parsed.drafts);
  }

  function saveSettings(next: LlmSettings) {
    setSettings(next);
    sessionStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    setToast("Settings saved for this browser session.");
  }

  const liveReady =
    Boolean(settings.apiKey) ||
    Boolean(llmStatus?.serverConfigured) ||
    (settings.provider === "compatible" && Boolean(settings.baseUrl));

  return (
    <div className="min-h-screen">
      <header className="border-b border-black/20 bg-[var(--header)] text-[color:var(--header-ink)]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[color:var(--header-kicker)]">
              IT operations portfolio
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">Ticket Triage</h1>
            <p className="mt-1 max-w-2xl text-sm text-[color:var(--header-muted)]">
              Auto-sorting help desk queue by Shervin Wilkinson. New tickets are
              categorized, prioritized, routed, and given a first-response draft.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs">
              {mode === "smart" ? "Smart Triage" : "Live LLM"}
            </span>
            <ThemeToggle />
            <button
              type="button"
              className="rounded-full border border-white/20 px-3 py-2 text-sm hover:bg-white/10"
              onClick={() => setPanel("settings")}
            >
              Settings
            </button>
            <button
              type="button"
              className="rounded-full bg-[var(--cta)] px-4 py-2 text-sm font-medium text-[color:var(--cta-ink)] hover:bg-white"
              onClick={() => {
                setPanel("new");
                setPreview(null);
              }}
            >
              New ticket
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6">
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi label="Total tickets" value={String(tickets.length)} hint="Sample queue plus anything you add" />
          <Kpi label="Critical / High" value={String(criticalHigh)} hint="Needs a faster first response" />
          <Kpi label="Auto-triaged" value={`${autoPct}%`} hint="Category, priority, route, and draft present" />
          <Kpi
            label="Est. triage time saved"
            value={formatMinutesSaved(tickets.length)}
            hint="About 4 minutes of manual sorting per ticket"
          />
        </section>

        <Charts tickets={tickets} />

        <section className="rounded-2xl border border-line bg-card p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-lg font-semibold">Ticket queue</h2>
              <p className="text-sm text-muted">
                {filtered.length} shown. Fictional workplace tickets for the demo.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="rounded-full border border-line px-3 py-2 text-sm hover:bg-subtle"
                onClick={() => setPanel("csv")}
              >
                Import CSV
              </button>
              <button
                type="button"
                className="rounded-full border border-line px-3 py-2 text-sm hover:bg-subtle"
                onClick={exportCsv}
              >
                Export CSV
              </button>
              <button
                type="button"
                className="rounded-full border border-line px-3 py-2 text-sm hover:bg-subtle"
                onClick={resetQueue}
              >
                Reset sample queue
              </button>
            </div>
          </div>

          <div className="mt-4 grid gap-2 md:grid-cols-4">
            <label className="text-sm md:col-span-1">
              <span className="mb-1 block text-muted">Search</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="ID, person, keyword"
                className="w-full rounded-xl border border-line bg-field px-3 py-2"
              />
            </label>
            <FilterSelect
              label="Category"
              value={category}
              onChange={(value) => setCategory(value as "All" | Category)}
              options={["All", ...CATEGORIES]}
            />
            <FilterSelect
              label="Priority"
              value={priority}
              onChange={(value) => setPriority(value as "All" | Priority)}
              options={["All", ...PRIORITIES]}
            />
            <FilterSelect
              label="Status"
              value={status}
              onChange={(value) => setStatus(value as "All" | Status)}
              options={["All", ...STATUSES]}
            />
          </div>

          <div className="mt-4 hidden overflow-x-auto md:block">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="py-2 pr-3 font-medium">Ticket</th>
                  <th className="py-2 pr-3 font-medium">Category</th>
                  <th className="py-2 pr-3 font-medium">Priority</th>
                  <th className="py-2 pr-3 font-medium">Team</th>
                  <th className="py-2 pr-3 font-medium">SLA</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 font-medium">Confidence</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((ticket) => (
                  <tr
                    key={ticket.id}
                    className="cursor-pointer border-b border-[var(--row-line)] hover:bg-[var(--row-hover)]"
                    onClick={() => setSelectedId(ticket.id)}
                  >
                    <td className="py-3 pr-3">
                      <div className="font-mono text-xs text-muted">{ticket.id}</div>
                      <div className="font-medium">{ticket.title}</div>
                      <div className="text-xs text-muted">
                        {ticket.requester} · {ticket.department}
                      </div>
                    </td>
                    <td className="py-3 pr-3">{ticket.category}</td>
                    <td className="py-3 pr-3">
                      <span className={`rounded-full px-2 py-1 text-xs ${priorityClass(ticket.priority)}`}>
                        {ticket.priority}
                      </span>
                    </td>
                    <td className="py-3 pr-3">{ticket.assignedTeam}</td>
                    <td className="py-3 pr-3">{ticket.slaTarget}</td>
                    <td className="py-3 pr-3">
                      <span className={`rounded-full px-2 py-1 text-xs ${statusClass(ticket.status)}`}>
                        {ticket.status}
                      </span>
                    </td>
                    <td className="py-3 font-mono text-xs">{ticket.confidence}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 grid gap-3 md:hidden">
            {filtered.map((ticket) => (
              <button
                key={ticket.id}
                type="button"
                className="rounded-2xl border border-line bg-field p-3 text-left"
                onClick={() => setSelectedId(ticket.id)}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-muted">{ticket.id}</span>
                  <span className={`rounded-full px-2 py-1 text-xs ${priorityClass(ticket.priority)}`}>
                    {ticket.priority}
                  </span>
                </div>
                <div className="mt-1 font-medium">{ticket.title}</div>
                <div className="mt-2 text-xs text-muted">
                  {ticket.category} · {ticket.assignedTeam}
                </div>
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <p className="mt-6 text-sm text-muted">No tickets match these filters.</p>
          ) : null}
        </section>
      </main>

      <footer className="mx-auto max-w-7xl px-4 pb-8 text-sm text-muted sm:px-6">
        Built by Shervin Wilkinson as an IT and AI engineering portfolio project.
        Smart Triage runs locally with weighted rules. Live LLM mode is optional.
      </footer>

      {selected ? (
        <div className="fixed inset-0 z-30 flex justify-end bg-[var(--overlay)]">
          <button
            type="button"
            className="h-full flex-1 cursor-default"
            aria-label="Close ticket details"
            onClick={() => setSelectedId(null)}
          />
          <aside className="flex h-full w-full max-w-xl flex-col overflow-y-auto bg-card shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <p className="font-mono text-xs text-muted">{selected.id}</p>
                <h2 className="text-xl font-semibold">{selected.title}</h2>
                <p className="mt-1 text-sm text-muted">
                  {selected.requester} · {selected.department} · {formatWhen(selected.submittedAt)}
                </p>
              </div>
              <button
                type="button"
                className="rounded-full border border-line px-3 py-1 text-sm"
                onClick={() => setSelectedId(null)}
              >
                Close
              </button>
            </div>
            <div className="space-y-4 px-5 py-4">
              <p className="text-sm leading-6">{selected.description}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm">
                  <span className="mb-1 block text-muted">Status</span>
                  <select
                    className="w-full rounded-xl border border-line bg-field px-3 py-2"
                    value={selected.status}
                    onChange={(event) =>
                      updateTicket(selected.id, { status: event.target.value as Status })
                    }
                  >
                    {STATUSES.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-muted">Category</span>
                  <select
                    className="w-full rounded-xl border border-line bg-field px-3 py-2"
                    value={selected.category}
                    onChange={(event) =>
                      updateTicket(selected.id, {
                        category: event.target.value as Category,
                        overridden: true,
                      })
                    }
                  >
                    {CATEGORIES.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-muted">Priority</span>
                  <select
                    className="w-full rounded-xl border border-line bg-field px-3 py-2"
                    value={selected.priority}
                    onChange={(event) =>
                      updateTicket(selected.id, {
                        priority: event.target.value as Priority,
                        overridden: true,
                      })
                    }
                  >
                    {PRIORITIES.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-muted">Assigned team</span>
                  <select
                    className="w-full rounded-xl border border-line bg-field px-3 py-2"
                    value={selected.assignedTeam}
                    onChange={(event) =>
                      updateTicket(selected.id, {
                        assignedTeam: event.target.value as Team,
                        overridden: true,
                      })
                    }
                  >
                    {TEAMS.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="rounded-2xl bg-subtle p-4">
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className={`rounded-full px-2 py-1 ${priorityClass(selected.priority)}`}>
                    {selected.priority}
                  </span>
                  <span className="badge badge-chip">
                    {selected.confidence}% confidence
                  </span>
                  <span className="badge badge-chip">
                    SLA {selected.slaTarget}
                  </span>
                  <span className="badge badge-chip">
                    {selected.triageMode === "llm" ? "Live LLM" : "Smart Triage"}
                  </span>
                  {selected.overridden ? (
                    <span className="badge badge-chip">Manually adjusted</span>
                  ) : null}
                </div>
                <h3 className="mt-3 text-sm font-semibold">Triage reasoning</h3>
                <p className="mt-1 text-sm leading-6 text-muted">{selected.reasoning}</p>
                {selected.fallbackNote ? (
                  <p className="mt-2 text-sm text-[color:var(--warning)]">{selected.fallbackNote}</p>
                ) : null}
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">First response draft</h3>
                  <button
                    type="button"
                    className="rounded-full border border-line px-3 py-1 text-sm"
                    onClick={async () => {
                      await navigator.clipboard.writeText(selected.firstResponse);
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1600);
                    }}
                  >
                    {copied ? "Copied" : "Copy draft"}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap rounded-2xl border border-line bg-field p-4 font-sans text-sm leading-6">
                  {selected.firstResponse}
                </pre>
              </div>
            </div>
          </aside>
        </div>
      ) : null}

      {panel === "new" ? (
        <Modal title="Submit a ticket" onClose={() => !busy && setPanel(null)}>
          <div className="flex flex-wrap gap-2">
            {QUICK_EXAMPLES.map((example) => (
              <button
                key={example.label}
                type="button"
                className="rounded-full border border-line px-3 py-1 text-sm hover:bg-subtle"
                onClick={() =>
                  setDraft({
                    title: example.title,
                    description: example.description,
                    requester: example.requester,
                    department: example.department,
                  })
                }
              >
                {example.label}
              </button>
            ))}
          </div>
          <TicketForm draft={draft} onChange={setDraft} />
          <button
            type="button"
            disabled={busy}
            className="mt-4 w-full rounded-full bg-pine px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"
            onClick={() => submitDraft(draft)}
          >
            {busy ? TRIAGE_STEPS[step] : "Sort ticket"}
          </button>
          {busy ? (
            <ol className="mt-3 space-y-1 text-sm text-muted">
              {TRIAGE_STEPS.map((label, index) => (
                <li key={label} className={index <= step ? "text-accent" : ""}>
                  {index < step ? "Done" : index === step ? "Now" : "Next"} · {label}
                </li>
              ))}
            </ol>
          ) : null}
          {preview ? (
            <div className="mt-4 rounded-2xl bg-subtle p-4 text-sm">
              <p className="font-medium">
                {preview.id} · {preview.category} · {preview.priority}
              </p>
              <p className="mt-1 text-muted">
                {preview.assignedTeam} · SLA {preview.slaTarget} · {preview.confidence}% confidence
              </p>
              <p className="mt-2 leading-6">{preview.reasoning}</p>
              <button
                type="button"
                className="mt-3 rounded-full border border-line bg-field px-3 py-1"
                onClick={() => {
                  setSelectedId(preview.id);
                  setPanel(null);
                }}
              >
                Open ticket
              </button>
            </div>
          ) : null}
        </Modal>
      ) : null}

      {panel === "csv" ? (
        <Modal title="Batch import" onClose={() => !busy && setPanel(null)}>
          <p className="text-sm leading-6 text-muted">
            Upload a CSV with title and description columns. Requester and department
            are optional. Up to 50 rows are sorted in one batch.
          </p>
          <a
            className="mt-2 inline-block text-sm text-accent underline"
            href="/sample-tickets.csv"
            download
          >
            Download sample CSV
          </a>
          <label className="mt-4 block rounded-2xl border border-dashed border-line bg-subtle px-4 py-6 text-center text-sm">
            <span className="block font-medium">Choose a CSV file</span>
            <input
              className="mt-3 block w-full text-sm"
              type="file"
              accept=".csv,text/csv"
              onChange={(event) => onCsvFile(event.target.files?.[0])}
            />
          </label>
          {csvName ? <p className="mt-2 text-sm text-muted">{csvName}</p> : null}
          {csvError ? <p className="mt-2 text-sm text-[color:var(--danger)]">{csvError}</p> : null}
          {csvDrafts.length > 0 ? (
            <p className="mt-2 text-sm">{csvDrafts.length} tickets ready to sort.</p>
          ) : null}
          {batchProgress ? <p className="mt-2 text-sm text-accent">{batchProgress}</p> : null}
          <button
            type="button"
            disabled={busy || csvDrafts.length === 0}
            className="mt-4 w-full rounded-full bg-pine px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"
            onClick={importBatch}
          >
            {busy ? "Sorting batch" : "Sort imported tickets"}
          </button>
        </Modal>
      ) : null}

      {panel === "settings" ? (
        <Modal title="Triage settings" onClose={() => setPanel(null)}>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Mode</legend>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="radio"
                name="mode"
                checked={mode === "smart"}
                onChange={() => setMode("smart")}
              />
              <span>
                <strong>Smart Triage.</strong> Default. Weighted keyword and rule
                classifier. No API key required.
              </span>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="radio"
                name="mode"
                checked={mode === "llm"}
                onChange={() => setMode("llm")}
              />
              <span>
                <strong>Live LLM.</strong> Optional. Uses Gemini, OpenAI, or an
                OpenAI-compatible endpoint. If no key is set, tickets stay on Smart Triage.
              </span>
            </label>
          </fieldset>

          <p className="mt-3 text-sm text-muted">
            {llmStatus?.serverConfigured
              ? `Server key detected for ${llmStatus.provider}${llmStatus.model ? ` (${llmStatus.model})` : ""}.`
              : "No server API key is configured. You can still paste a key for this browser session."}
          </p>

          <div className="mt-4 grid gap-3">
            <label className="text-sm">
              <span className="mb-1 block text-muted">Provider</span>
              <select
                className="w-full rounded-xl border border-line bg-field px-3 py-2"
                value={settings.provider}
                onChange={(event) =>
                  setSettings({
                    ...settings,
                    provider: event.target.value as LlmProvider,
                  })
                }
              >
                <option value="gemini">Gemini</option>
                <option value="openai">OpenAI</option>
                <option value="compatible">OpenAI-compatible / Ollama</option>
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-muted">Model</span>
              <input
                className="w-full rounded-xl border border-line bg-field px-3 py-2"
                value={settings.model}
                placeholder="Leave blank for the default model"
                onChange={(event) => setSettings({ ...settings, model: event.target.value })}
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-muted">API key</span>
              <input
                className="w-full rounded-xl border border-line bg-field px-3 py-2"
                type="password"
                autoComplete="off"
                value={settings.apiKey}
                placeholder="Optional if the server already has a key"
                onChange={(event) => setSettings({ ...settings, apiKey: event.target.value })}
              />
            </label>
            {settings.provider === "compatible" ? (
              <label className="text-sm">
                <span className="mb-1 block text-muted">Endpoint URL</span>
                <input
                  className="w-full rounded-xl border border-line bg-field px-3 py-2"
                  value={settings.baseUrl}
                  placeholder="http://127.0.0.1:11434"
                  onChange={(event) =>
                    setSettings({ ...settings, baseUrl: event.target.value })
                  }
                />
              </label>
            ) : null}
          </div>
          <p className="mt-3 text-xs leading-5 text-muted">
            A session key stays in this browser tab and is sent only to this app when
            Live LLM mode sorts a ticket. It is not written into the page bundle.
            A custom endpoint uses the key entered here. The server key is used only
            for the built-in Gemini and OpenAI providers.
            {mode === "llm" && !liveReady
              ? " Live LLM is selected, but no key or endpoint is available yet."
              : ""}
          </p>
          <button
            type="button"
            className="mt-4 w-full rounded-full bg-pine px-4 py-2.5 text-sm font-medium text-white"
            onClick={() => {
              saveSettings(settings);
              setPanel(null);
            }}
          >
            Save settings
          </button>
        </Modal>
      ) : null}

      {toast ? (
        <div className="fixed bottom-4 left-1/2 z-40 w-[min(92vw,28rem)] -translate-x-1/2 rounded-full bg-[var(--header)] px-4 py-2 text-center text-sm text-[color:var(--header-ink)] shadow-lg">
          {toast}
        </div>
      ) : null}
    </div>
  );
}

function Kpi({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <article className="rounded-2xl border border-line bg-card p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-2 font-mono text-3xl tracking-tight">{value}</p>
      <p className="mt-2 text-xs leading-5 text-muted">{hint}</p>
    </article>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
}) {
  return (
    <label className="text-sm">
      <span className="mb-1 block text-muted">{label}</span>
      <select
        className="w-full rounded-xl border border-line bg-field px-3 py-2"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[var(--overlay)] p-0 sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-card p-5 shadow-2xl sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button
            type="button"
            className="rounded-full border border-line px-3 py-1 text-sm"
            onClick={onClose}
          >
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function TicketForm({
  draft,
  onChange,
}: {
  draft: TicketDraft;
  onChange: (draft: TicketDraft) => void;
}) {
  return (
    <div className="mt-4 grid gap-3">
      <label className="text-sm">
        <span className="mb-1 block text-muted">Title</span>
        <input
          className="w-full rounded-xl border border-line bg-field px-3 py-2"
          value={draft.title}
          onChange={(event) => onChange({ ...draft, title: event.target.value })}
        />
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-muted">Description</span>
        <textarea
          className="min-h-28 w-full rounded-xl border border-line bg-field px-3 py-2"
          value={draft.description}
          onChange={(event) => onChange({ ...draft, description: event.target.value })}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block text-muted">Requester</span>
          <input
            className="w-full rounded-xl border border-line bg-field px-3 py-2"
            value={draft.requester}
            onChange={(event) => onChange({ ...draft, requester: event.target.value })}
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-muted">Department</span>
          <input
            className="w-full rounded-xl border border-line bg-field px-3 py-2"
            value={draft.department}
            onChange={(event) => onChange({ ...draft, department: event.target.value })}
          />
        </label>
      </div>
    </div>
  );
}
