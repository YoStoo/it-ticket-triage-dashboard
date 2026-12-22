import { draftToRaw, smartTriage } from "@/lib/classifier";
import { triageWithOptionalLlm } from "@/lib/server/llm";
import type { LlmProvider, LlmSettings, TicketDraft } from "@/lib/types";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 40;
const hits = new Map<string, number[]>();

function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim();
  return ip || "local";
}

function allow(key: string): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

function readDraft(value: unknown): TicketDraft | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Record<string, unknown>;
  const title = typeof data.title === "string" ? data.title.trim() : "";
  const description =
    typeof data.description === "string" ? data.description.trim() : "";
  if (title.length < 3 || description.length < 8) return null;
  if (title.length > 180 || description.length > 4000) return null;
  return {
    title,
    description,
    requester:
      typeof data.requester === "string" && data.requester.trim()
        ? data.requester.trim().slice(0, 80)
        : "Requester",
    department:
      typeof data.department === "string" && data.department.trim()
        ? data.department.trim().slice(0, 80)
        : "General",
  };
}

function readSettings(value: unknown): Partial<LlmSettings> | undefined {
  if (!value || typeof value !== "object") return undefined;
  const data = value as Record<string, unknown>;
  const provider = data.provider;
  const settings: Partial<LlmSettings> = {};
  if (provider === "gemini" || provider === "openai" || provider === "compatible") {
    settings.provider = provider as LlmProvider;
  }
  if (typeof data.model === "string") settings.model = data.model.trim().slice(0, 80);
  if (typeof data.apiKey === "string") settings.apiKey = data.apiKey.trim().slice(0, 300);
  if (typeof data.baseUrl === "string") settings.baseUrl = data.baseUrl.trim().slice(0, 300);
  return settings;
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > 20_000) {
    return Response.json({ error: "Request is too large." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send a JSON ticket." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return Response.json({ error: "Send a JSON ticket." }, { status: 400 });
  }

  const payload = body as Record<string, unknown>;
  const draft = readDraft(payload.ticket);
  if (!draft) {
    return Response.json(
      { error: "Title and description are required." },
      { status: 400 },
    );
  }

  const id =
    typeof payload.id === "string" && /^INC-\d{3,6}$/.test(payload.id)
      ? payload.id
      : "INC-0000";
  const ticket = draftToRaw(draft, id);
  const mode = payload.mode === "llm" ? "llm" : "smart";

  if (mode === "smart") {
    return Response.json({ result: smartTriage(ticket) });
  }

  if (!allow(clientKey(request))) {
    return Response.json(
      {
        result: smartTriage(ticket),
        fallbackNote:
          "Live model requests are temporarily limited, so Smart Triage was used.",
      },
      { status: 200 },
    );
  }

  const outcome = await triageWithOptionalLlm(ticket, readSettings(payload.settings));
  return Response.json(outcome);
}
