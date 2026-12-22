export const CATEGORIES = [
  "Network & VPN",
  "Identity & Access",
  "Endpoint Hardware",
  "Security",
  "Software",
  "Printing",
  "SaaS Access",
  "Email & Collaboration",
] as const;

export const PRIORITIES = ["Critical", "High", "Medium", "Low"] as const;

export const STATUSES = ["New", "In Progress", "Waiting", "Resolved"] as const;

export const TEAMS = [
  "Tier 1 Help Desk",
  "Network Ops",
  "IAM & Security",
  "Endpoint Engineering",
  "Security Operations",
] as const;

export type Category = (typeof CATEGORIES)[number];
export type Priority = (typeof PRIORITIES)[number];
export type Status = (typeof STATUSES)[number];
export type Team = (typeof TEAMS)[number];
export type TriageMode = "smart" | "llm";
export type LlmProvider = "gemini" | "openai" | "compatible";

export interface RawTicket {
  id: string;
  title: string;
  description: string;
  requester: string;
  department: string;
  submittedAt: string;
  status: Status;
}

export interface TriageResult {
  category: Category;
  priority: Priority;
  confidence: number;
  reasoning: string;
  assignedTeam: Team;
  slaTarget: string;
  firstResponse: string;
  triageMode: TriageMode;
  matchedSignals: string[];
}

export interface Ticket extends RawTicket, TriageResult {
  overridden: boolean;
  fallbackNote?: string;
}

export interface TicketDraft {
  title: string;
  description: string;
  requester: string;
  department: string;
}

export interface LlmSettings {
  provider: LlmProvider;
  model: string;
  apiKey: string;
  baseUrl: string;
}

export interface LlmStatus {
  serverConfigured: boolean;
  provider: LlmProvider | null;
  model: string | null;
  compatibleEndpointConfigured: boolean;
}
