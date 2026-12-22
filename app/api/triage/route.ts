import { draftToRaw, smartTriage } from "@/lib/classifier";
import { llmCallUsesServerKey, triageWithOptionalLlm } from "@/lib/server/llm";
import type { LlmProvider, LlmSettings, TicketDraft } from "@/lib/types";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_LLM_REQUESTS = 60;
const MAX_SERVER_KEY_REQUESTS = 30;
const MAX_BODY_BYTES = 20_000;

const llmHits: number[] = [];
const serverKeyHits: number[] = [];

function allow(bucket: number[], limit: number): boolean {
  const now = Date.now();
  const recent = bucket.filter((time) => now - time < WINDOW_MS);
  bucket.length = 0;
  bucket.push(...recent);
  if (recent.length >= limit) return false;
  bucket.push(now);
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

async function readJsonBody(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("empty");

  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new Error("too-large");
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch (error) {
    if (error instanceof Error && error.message === "too-large") {
      return Response.json({ error: "Request is too large." }, { status: 413 });
    }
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

  const settings = readSettings(payload.settings);
  if (!allow(llmHits, MAX_LLM_REQUESTS)) {
    return Response.json({
      result: smartTriage(ticket),
      fallbackNote:
        "Live model requests are temporarily limited, so Smart Triage was used.",
    });
  }

  if (llmCallUsesServerKey(settings) && !allow(serverKeyHits, MAX_SERVER_KEY_REQUESTS)) {
    return Response.json({
      result: smartTriage(ticket),
      fallbackNote:
        "Live model requests are temporarily limited, so Smart Triage was used.",
    });
  }

  const outcome = await triageWithOptionalLlm(ticket, settings);
  return Response.json(outcome);
}
