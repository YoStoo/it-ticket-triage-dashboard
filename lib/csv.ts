import type { Ticket, TicketDraft } from "./types";

const HEADER_ALIASES: Record<string, keyof TicketDraft> = {
  title: "title",
  subject: "title",
  summary: "title",
  description: "description",
  body: "description",
  details: "description",
  requester: "requester",
  name: "requester",
  user: "requester",
  department: "department",
  dept: "department",
  team: "department",
};

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  const input = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        cell += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (char === "\n") {
      row.push(cell.trim());
      if (row.some((value) => value.length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") {
      cell += char;
    }
  }

  row.push(cell.trim());
  if (row.some((value) => value.length > 0)) rows.push(row);
  return rows;
}

export function draftsFromCsv(text: string): {
  drafts: TicketDraft[];
  error?: string;
} {
  const rows = parseCsv(text);
  if (rows.length < 2) {
    return { drafts: [], error: "The CSV needs a header row and at least one ticket." };
  }

  const headers = rows[0].map((header) => header.toLowerCase().replace(/[^a-z]/g, ""));
  const index: Partial<Record<keyof TicketDraft, number>> = {};
  headers.forEach((header, column) => {
    const key = HEADER_ALIASES[header];
    if (key && index[key] === undefined) index[key] = column;
  });

  if (index.title === undefined || index.description === undefined) {
    return {
      drafts: [],
      error: "CSV must include title and description columns.",
    };
  }

  const drafts: TicketDraft[] = [];
  for (const row of rows.slice(1, 51)) {
    const title = row[index.title]?.trim() ?? "";
    const description = row[index.description]?.trim() ?? "";
    if (!title || !description) continue;
    drafts.push({
      title: title.slice(0, 180),
      description: description.slice(0, 4000),
      requester: (index.requester !== undefined ? row[index.requester] : "")?.slice(0, 80) || "Requester",
      department:
        (index.department !== undefined ? row[index.department] : "")?.slice(0, 80) ||
        "General",
    });
  }

  if (drafts.length === 0) {
    return { drafts: [], error: "No rows had both a title and a description." };
  }

  return { drafts };
}

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function ticketsToCsv(tickets: Ticket[]): string {
  const headers = [
    "id",
    "title",
    "description",
    "requester",
    "department",
    "status",
    "category",
    "priority",
    "confidence",
    "assignedTeam",
    "slaTarget",
    "triageMode",
    "reasoning",
    "firstResponse",
    "submittedAt",
  ];

  const lines = [headers.join(",")];
  for (const ticket of tickets) {
    lines.push(
      [
        ticket.id,
        ticket.title,
        ticket.description,
        ticket.requester,
        ticket.department,
        ticket.status,
        ticket.category,
        ticket.priority,
        String(ticket.confidence),
        ticket.assignedTeam,
        ticket.slaTarget,
        ticket.triageMode,
        ticket.reasoning,
        ticket.firstResponse,
        ticket.submittedAt,
      ]
        .map((value) => csvEscape(value))
        .join(","),
    );
  }
  return `${lines.join("\n")}\n`;
}

export function downloadText(filename: string, text: string, type: string) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
