import type { Category, Priority, Team } from "./types";

export const SLA_BY_PRIORITY: Record<Priority, string> = {
  Critical: "15 minutes",
  High: "1 hour",
  Medium: "4 business hours",
  Low: "1 business day",
};

export const PRIORITY_RANK: Record<Priority, number> = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
};

export const CATEGORY_TEAM: Record<Category, Team> = {
  "Network & VPN": "Network Ops",
  "Identity & Access": "IAM & Security",
  "Endpoint Hardware": "Endpoint Engineering",
  Security: "Security Operations",
  Software: "Tier 1 Help Desk",
  Printing: "Tier 1 Help Desk",
  "SaaS Access": "IAM & Security",
  "Email & Collaboration": "Tier 1 Help Desk",
};

export const MANUAL_TRIAGE_MINUTES = 4;
export const AUTO_TRIAGE_MINUTES = 0.15;

export function formatMinutesSaved(ticketCount: number): string {
  const saved = Math.max(
    0,
    ticketCount * (MANUAL_TRIAGE_MINUTES - AUTO_TRIAGE_MINUTES),
  );
  if (saved < 60) return `${Math.round(saved)} min`;
  const hours = saved / 60;
  return `${hours.toFixed(hours >= 10 ? 0 : 1)} hr`;
}

export function firstName(requester: string): string {
  const trimmed = requester.trim();
  if (!trimmed) return "there";
  return trimmed.split(/\s+/)[0] ?? "there";
}
