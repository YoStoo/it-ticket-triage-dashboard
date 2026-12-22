import {
  isCategory,
  isPriority,
  isTeam,
  smartTriage,
} from "../classifier";
import { SLA_BY_PRIORITY } from "../catalog";
import type {
  LlmProvider,
  LlmSettings,
  RawTicket,
  TriageResult,
} from "../types";
import { assertSafeLlmBaseUrl, fetchPinned } from "./safe-url";

const OFFICIAL_OPENAI_BASE = "https://api.openai.com/v1";

const DEFAULT_MODELS: Record<LlmProvider, string> = {
  gemini: "gemini-2.5-flash",
  openai: "gpt-4o-mini",
  compatible: "llama3.1",
};

export function serverLlmConfig(): {
  provider: LlmProvider | null;
  model: string | null;
  apiKey: string;
  baseUrl: string;
} {
  const forced = process.env.LLM_PROVIDER?.trim().toLowerCase();
  const geminiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const openaiKey = process.env.OPENAI_API_KEY?.trim() ?? "";
  const baseUrl = process.env.OPENAI_BASE_URL?.trim() ?? "";

  let provider: LlmProvider | null = null;
  if (forced === "gemini" || forced === "openai" || forced === "compatible") {
    provider = forced;
  } else if (baseUrl && openaiKey) {
    provider = "compatible";
  } else if (openaiKey) {
    provider = "openai";
  } else if (geminiKey) {
    provider = "gemini";
  }

  const apiKey =
    provider === "gemini" ? geminiKey : provider ? openaiKey : "";
  const model =
    process.env.LLM_MODEL?.trim() ||
    (provider ? DEFAULT_MODELS[provider] : null);

  return { provider, model, apiKey, baseUrl };
}

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() ?? trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1) {
    throw new Error("The model did not return JSON.");
  }
  return JSON.parse(candidate.slice(start, end + 1));
}

function asString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function normalizeLlmResult(
  ticket: RawTicket,
  payload: unknown,
): TriageResult {
  if (!payload || typeof payload !== "object") {
    throw new Error("The model returned an unexpected shape.");
  }
  const data = payload as Record<string, unknown>;
  const category = asString(data.category, 80);
  const priority = asString(data.priority, 20);
  const assignedTeam = asString(data.assignedTeam, 80);
  const reasoning = asString(data.reasoning, 1200);
  const firstResponse = asString(data.firstResponse, 4000);
  const confidenceRaw =
    typeof data.confidence === "number"
      ? data.confidence
      : Number(asString(data.confidence, 8));

  if (!isCategory(category) || !isPriority(priority) || !isTeam(assignedTeam)) {
    throw new Error("The model returned a category, priority, or team outside the allowed list.");
  }
  if (!reasoning || !firstResponse || !Number.isFinite(confidenceRaw)) {
    throw new Error("The model omitted required triage fields.");
  }

  const confidence = Math.max(1, Math.min(99, Math.round(confidenceRaw)));
  const slaTarget =
    asString(data.slaTarget, 40) || SLA_BY_PRIORITY[priority];

  return {
    category,
    priority,
    confidence,
    reasoning,
    assignedTeam,
    slaTarget,
    firstResponse,
    triageMode: "llm",
    matchedSignals: [],
  };
}

function systemPrompt(): string {
  return [
    "You triage workplace IT help desk tickets.",
    "Return only JSON with keys: category, priority, confidence, reasoning, assignedTeam, slaTarget, firstResponse.",
    "category must be one of: Network & VPN, Identity & Access, Endpoint Hardware, Security, Software, Printing, SaaS Access, Email & Collaboration.",
    "priority must be one of: Critical, High, Medium, Low.",
    "assignedTeam must be one of: Tier 1 Help Desk, Network Ops, IAM & Security, Endpoint Engineering, Security Operations.",
    "confidence is an integer from 1 to 99.",
    "slaTarget should be one of: 15 minutes, 1 hour, 4 business hours, 1 business day.",
    "reasoning is 2 or 3 plain sentences explaining the category, priority, and routing.",
    "firstResponse is a ready-to-send reply to the requester. Use their first name, mention the ticket id, give safe next steps, and sign off with the assigned team.",
    "Do not invent ticket facts that are not in the submission.",
  ].join(" ");
}

function userPrompt(ticket: RawTicket): string {
  return [
    `Ticket id: ${ticket.id}`,
    `Requester: ${ticket.requester}`,
    `Department: ${ticket.department}`,
    `Title: ${ticket.title}`,
    `Description: ${ticket.description}`,
  ].join("\n");
}

async function readModelText(response: Response): Promise<string> {
  const raw = await response.text();
  if (raw.length > 200_000) {
    throw new Error("The model response was too large.");
  }
  if (!response.ok) {
    throw new Error(`The model provider returned HTTP ${response.status}.`);
  }
  return raw;
}

async function callGemini(
  ticket: RawTicket,
  apiKey: string,
  model: string,
): Promise<string> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt() }] },
      contents: [{ role: "user", parts: [{ text: userPrompt(ticket) }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
      },
    }),
    redirect: "error",
    signal: AbortSignal.timeout(20_000),
  });

  const raw = await readModelText(response);
  const parsed = JSON.parse(raw) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = parsed.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("")
    .trim();
  if (!text) throw new Error("Gemini returned an empty response.");
  return text;
}

function safeModelName(model: string, fallback: string): string {
  const trimmed = model.trim();
  if (/^[a-zA-Z0-9._:-]{1,80}$/.test(trimmed)) return trimmed;
  return fallback;
}

async function callOpenAiCompatible(
  ticket: RawTicket,
  apiKey: string,
  model: string,
  baseUrl: string,
): Promise<string> {
  const safe = await assertSafeLlmBaseUrl(baseUrl);
  const pathSuffix = safe.url.pathname.replace(/\/+$/, "").endsWith("/v1")
    ? "/chat/completions"
    : "/v1/chat/completions";

  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (apiKey) headers.authorization = `Bearer ${apiKey}`;

  const response = await fetchPinned(safe, pathSuffix, {
    headers,
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt() },
        { role: "user", content: userPrompt(ticket) },
      ],
    }),
    timeoutMs: 20_000,
  });

  if (response.text.length > 200_000) {
    throw new Error("The model response was too large.");
  }
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`The model provider returned HTTP ${response.status}.`);
  }

  const parsed = JSON.parse(response.text) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = parsed.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("The model returned an empty response.");
  return text;
}

function serverKeyFor(provider: LlmProvider): string {
  if (provider === "gemini") return process.env.GEMINI_API_KEY?.trim() ?? "";
  return process.env.OPENAI_API_KEY?.trim() ?? "";
}

export async function triageWithOptionalLlm(
  ticket: RawTicket,
  settings?: Partial<LlmSettings>,
): Promise<{ result: TriageResult; fallbackNote?: string }> {
  const server = serverLlmConfig();
  const provider = settings?.provider || server.provider;
  const visitorKey = settings?.apiKey?.trim() ?? "";
  const visitorBase = settings?.baseUrl?.trim() ?? "";
  const model = safeModelName(
    settings?.model?.trim() || server.model || "",
    provider ? DEFAULT_MODELS[provider] : DEFAULT_MODELS.openai,
  );

  if (!provider) {
    return {
      result: smartTriage(ticket),
      fallbackNote: "No live model is configured, so Smart Triage was used.",
    };
  }

  // A server key is only ever sent to the official provider, or to the
  // endpoint the owner configured in the environment. A visitor-supplied
  // URL must use the visitor's own key, or no key at all for a local model.
  let apiKey = "";
  let baseUrl = "";

  if (provider === "gemini") {
    apiKey = visitorKey || serverKeyFor("gemini");
    if (!apiKey) {
      return {
        result: smartTriage(ticket),
        fallbackNote: "No API key is available, so Smart Triage was used.",
      };
    }
  } else if (visitorBase) {
    apiKey = visitorKey;
    baseUrl = visitorBase;
    if (provider === "openai" && !apiKey) {
      return {
        result: smartTriage(ticket),
        fallbackNote:
          "A custom model endpoint needs its own API key, so Smart Triage was used.",
      };
    }
  } else if (provider === "openai") {
    apiKey = visitorKey || serverKeyFor("openai");
    baseUrl = OFFICIAL_OPENAI_BASE;
    if (!apiKey) {
      return {
        result: smartTriage(ticket),
        fallbackNote: "No API key is available, so Smart Triage was used.",
      };
    }
  } else {
    apiKey = visitorKey || (server.baseUrl ? serverKeyFor("openai") : "");
    baseUrl = server.baseUrl;
    if (!baseUrl) {
      return {
        result: smartTriage(ticket),
        fallbackNote:
          "No compatible model endpoint is configured, so Smart Triage was used.",
      };
    }
  }

  try {
    let text: string;
    if (provider === "gemini") {
      text = await callGemini(ticket, apiKey, model || DEFAULT_MODELS.gemini);
    } else {
      text = await callOpenAiCompatible(
        ticket,
        apiKey,
        model || DEFAULT_MODELS.compatible,
        baseUrl,
      );
    }

    return { result: normalizeLlmResult(ticket, extractJson(text)) };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The live model request failed.";
    return {
      result: smartTriage(ticket),
      fallbackNote: `${message} Smart Triage was used instead.`,
    };
  }
}

export function llmCallUsesServerKey(settings?: Partial<LlmSettings>): boolean {
  const server = serverLlmConfig();
  const provider = settings?.provider || server.provider;
  const visitorKey = settings?.apiKey?.trim() ?? "";
  const visitorBase = settings?.baseUrl?.trim() ?? "";
  if (!provider || visitorKey) return false;
  if (provider === "gemini") return Boolean(serverKeyFor("gemini"));
  if (visitorBase) return false;
  if (provider === "openai") return Boolean(serverKeyFor("openai"));
  return Boolean(server.baseUrl && serverKeyFor("openai"));
}
