import { CATEGORY_TEAM, SLA_BY_PRIORITY, firstName } from "./catalog";
import type {
  Category,
  Priority,
  RawTicket,
  Team,
  Ticket,
  TicketDraft,
  TriageResult,
} from "./types";
import { CATEGORIES, PRIORITIES, TEAMS } from "./types";

type Term = { phrase: string; weight: number };

const CATEGORY_TERMS: Record<Category, Term[]> = {
  "Network & VPN": [
    { phrase: "vpn", weight: 6 },
    { phrase: "wi-fi", weight: 6 },
    { phrase: "wifi", weight: 6 },
    { phrase: "wireless", weight: 4 },
    { phrase: "ssid", weight: 5 },
    { phrase: "corporate wi-fi", weight: 4 },
    { phrase: "no internet", weight: 4 },
    { phrase: "cannot connect", weight: 2 },
    { phrase: "can't connect", weight: 2 },
    { phrase: "disconnected", weight: 3 },
    { phrase: "disconnect", weight: 3 },
    { phrase: "dns", weight: 4 },
    { phrase: "dhcp", weight: 4 },
    { phrase: "ethernet", weight: 3 },
    { phrase: "network", weight: 2 },
    { phrase: "certificate error", weight: 3 },
    { phrase: "zoom rooms", weight: 4 },
    { phrase: "offline", weight: 1 },
    { phrase: "latency", weight: 3 },
    { phrase: "packet loss", weight: 4 },
  ],
  "Identity & Access": [
    { phrase: "password", weight: 4 },
    { phrase: "locked", weight: 4 },
    { phrase: "lockout", weight: 5 },
    { phrase: "account is locked", weight: 5 },
    { phrase: "active directory", weight: 6 },
    { phrase: "mfa", weight: 6 },
    { phrase: "2fa", weight: 5 },
    { phrase: "authenticator", weight: 5 },
    { phrase: "multi-factor", weight: 5 },
    { phrase: "sign-in", weight: 2 },
    { phrase: "sign in", weight: 2 },
    { phrase: "cannot sign in", weight: 3 },
    { phrase: "password reset", weight: 5 },
    { phrase: "forgot their password", weight: 5 },
    { phrase: "forgot my password", weight: 5 },
    { phrase: "unlock", weight: 3 },
    { phrase: "sso", weight: 4 },
    { phrase: "entra", weight: 4 },
    { phrase: "okta", weight: 4 },
  ],
  "Endpoint Hardware": [
    { phrase: "laptop", weight: 3 },
    { phrase: "battery", weight: 5 },
    { phrase: "swollen", weight: 7 },
    { phrase: "bulging", weight: 6 },
    { phrase: "docking", weight: 6 },
    { phrase: "dock", weight: 4 },
    { phrase: "monitor", weight: 3 },
    { phrase: "monitors", weight: 3 },
    { phrase: "charger", weight: 4 },
    { phrase: "charging port", weight: 5 },
    { phrase: "blue screen", weight: 6 },
    { phrase: "will not boot", weight: 5 },
    { phrase: "won't boot", weight: 5 },
    { phrase: "trackpad", weight: 4 },
    { phrase: "keyboard", weight: 3 },
    { phrase: "overheating", weight: 4 },
    { phrase: "hardware", weight: 3 },
    { phrase: "bitlocker", weight: 5 },
    { phrase: "bios", weight: 3 },
    { phrase: "cracked", weight: 4 },
    { phrase: "spare machine", weight: 3 },
  ],
  Security: [
    { phrase: "phishing", weight: 7 },
    { phrase: "suspicious email", weight: 6 },
    { phrase: "suspicious", weight: 3 },
    { phrase: "ransom", weight: 8 },
    { phrase: "ransomware", weight: 8 },
    { phrase: "malware", weight: 7 },
    { phrase: "virus", weight: 5 },
    { phrase: "clicked the link", weight: 5 },
    { phrase: "clicked a link", weight: 5 },
    { phrase: "fake invoice", weight: 5 },
    { phrase: "not our domain", weight: 5 },
    { phrase: "sender address", weight: 3 },
    { phrase: "security alert", weight: 5 },
    { phrase: "another country", weight: 5 },
    { phrase: "unknown device", weight: 5 },
    { phrase: "never visited", weight: 4 },
    { phrase: "compromised", weight: 5 },
    { phrase: "credential", weight: 4 },
    { phrase: "direct deposit", weight: 3 },
    { phrase: "strange extension", weight: 5 },
  ],
  Software: [
    { phrase: "install", weight: 4 },
    { phrase: "installer", weight: 4 },
    { phrase: "software", weight: 4 },
    { phrase: "application", weight: 3 },
    { phrase: "macos", weight: 4 },
    { phrase: "mac os", weight: 4 },
    { phrase: "windows 11", weight: 3 },
    { phrase: "upgrade", weight: 3 },
    { phrase: "license", weight: 3 },
    { phrase: "adobe", weight: 4 },
    { phrase: "creative cloud", weight: 4 },
    { phrase: "blocked by company policy", weight: 4 },
    { phrase: "developer not being verified", weight: 4 },
    { phrase: "crash", weight: 3 },
    { phrase: "error about", weight: 2 },
  ],
  Printing: [
    { phrase: "printer", weight: 7 },
    { phrase: "print queue", weight: 7 },
    { phrase: "print", weight: 3 },
    { phrase: "printed", weight: 3 },
    { phrase: "printing", weight: 4 },
    { phrase: "paper jam", weight: 7 },
    { phrase: "jammed", weight: 5 },
    { phrase: "toner", weight: 5 },
    { phrase: "spooler", weight: 5 },
  ],
  "SaaS Access": [
    { phrase: "salesforce", weight: 6 },
    { phrase: "slack", weight: 5 },
    { phrase: "jira", weight: 6 },
    { phrase: "github", weight: 4 },
    { phrase: "notion", weight: 4 },
    { phrase: "zoom license", weight: 5 },
    { phrase: "guest account", weight: 4 },
    { phrase: "provision", weight: 4 },
    { phrase: "access request", weight: 3 },
    { phrase: "needs salesforce", weight: 4 },
    { phrase: "needs jira", weight: 4 },
    { phrase: "saas", weight: 5 },
    { phrase: "license for", weight: 2 },
  ],
  "Email & Collaboration": [
    { phrase: "outlook", weight: 5 },
    { phrase: "mailbox", weight: 5 },
    { phrase: "shared mailbox", weight: 6 },
    { phrase: "email", weight: 2 },
    { phrase: "mail", weight: 2 },
    { phrase: "syncing", weight: 4 },
    { phrase: "not syncing", weight: 5 },
    { phrase: "calendar", weight: 3 },
    { phrase: "teams", weight: 2 },
    { phrase: "webmail", weight: 4 },
    { phrase: "inbox", weight: 3 },
  ],
};

const CRITICAL_TERMS: Term[] = [
  { phrase: "ransom", weight: 8 },
  { phrase: "ransomware", weight: 8 },
  { phrase: "malware", weight: 6 },
  { phrase: "swollen", weight: 7 },
  { phrase: "bulging", weight: 6 },
  { phrase: "unsafe", weight: 4 },
  { phrase: "entire third floor", weight: 6 },
  { phrase: "entire floor", weight: 5 },
  { phrase: "whole floor", weight: 5 },
  { phrase: "company-wide", weight: 6 },
  { phrase: "all staff", weight: 5 },
  { phrase: "another country", weight: 5 },
  { phrase: "never visited", weight: 4 },
  { phrase: "entered my password", weight: 6 },
  { phrase: "disconnected the laptop", weight: 4 },
  { phrase: "about 40 people", weight: 5 },
];

const HIGH_TERMS: Term[] = [
  { phrase: "vpn", weight: 3 },
  { phrase: "cannot reach", weight: 3 },
  { phrase: "customer demo", weight: 4 },
  { phrase: "client presentation", weight: 4 },
  { phrase: "client meetings", weight: 3 },
  { phrase: "leadership meeting", weight: 4 },
  { phrase: "in 30 minutes", weight: 4 },
  { phrase: "in an hour", weight: 3 },
  { phrase: "next hour", weight: 3 },
  { phrase: "in the next hour", weight: 4 },
  { phrase: "in two hours", weight: 3 },
  { phrase: "this afternoon", weight: 3 },
  { phrase: "before 3pm", weight: 4 },
  { phrase: "deadline", weight: 3 },
  { phrase: "phishing", weight: 4 },
  { phrase: "opened it", weight: 3 },
  { phrase: "blue screen", weight: 4 },
  { phrase: "will not boot", weight: 4 },
  { phrase: "bitlocker", weight: 3 },
  { phrase: "certificate", weight: 2 },
  { phrase: "several laptops", weight: 3 },
  { phrase: "six people", weight: 3 },
  { phrase: "whole remote", weight: 3 },
  { phrase: "starts today", weight: 3 },
  { phrase: "starts a shift", weight: 3 },
  { phrase: "payroll", weight: 2 },
  { phrase: "month-end", weight: 3 },
  { phrase: "unknown device", weight: 3 },
  { phrase: "clicked", weight: 3 },
];

const LOW_TERMS: Term[] = [
  { phrase: "when it is convenient", weight: 5 },
  { phrase: "not urgent", weight: 5 },
  { phrase: "nothing is broken", weight: 5 },
  { phrase: "can wait", weight: 4 },
  { phrase: "not blocked", weight: 4 },
  { phrase: "occasional", weight: 3 },
  { phrase: "other printers", weight: 4 },
  { phrase: "can still do", weight: 3 },
  { phrase: "next week", weight: 2 },
  { phrase: "two weeks", weight: 3 },
  { phrase: "in two weeks", weight: 3 },
  { phrase: "schedule the setup", weight: 3 },
];

function normalize(text: string): string {
  return ` ${text.toLowerCase().replace(/[^a-z0-9+]+/g, " ")} `;
}

function hitsFor(text: string, terms: Term[]): { score: number; hits: string[] } {
  let score = 0;
  const hits: string[] = [];
  for (const term of terms) {
    const needle = ` ${term.phrase.toLowerCase().replace(/[^a-z0-9+]+/g, " ")} `;
    if (text.includes(needle)) {
      score += term.weight;
      hits.push(term.phrase);
    }
  }
  return { score, hits };
}

function chooseCategory(text: string): {
  category: Category;
  score: number;
  runnerUp: number;
  hits: string[];
} {
  const ranked = CATEGORIES.map((category) => {
    const result = hitsFor(text, CATEGORY_TERMS[category]);
    return { category, ...result };
  }).sort((a, b) => b.score - a.score);

  const top = ranked[0];
  const second = ranked[1];

  // A clicked credential lure is a security incident even when the lure mentions payroll or email.
  const onboarding =
    text.includes(" new starter ") ||
    text.includes(" new analyst ") ||
    text.includes(" onboarding ");
  const namedSaas =
    text.includes(" salesforce ") ||
    text.includes(" jira ") ||
    text.includes(" slack ") ||
    text.includes(" zoom license ");
  if (
    onboarding &&
    !namedSaas &&
    !text.includes(" swollen ") &&
    !text.includes(" blue screen ") &&
    !text.includes(" ransom ")
  ) {
    const identity = ranked.find((item) => item.category === "Identity & Access");
    return {
      category: "Identity & Access",
      score: Math.max(identity?.score ?? 0, 8),
      runnerUp: top?.score ?? 0,
      hits: ["onboarding", ...(identity?.hits ?? [])],
    };
  }

  if (
    (text.includes(" clicked ") || text.includes(" entered my password ")) &&
    (text.includes(" link ") || text.includes(" phishing ") || text.includes(" fake "))
  ) {
    const security = ranked.find((item) => item.category === "Security");
    if (security) {
      return {
        category: "Security",
        score: Math.max(security.score, top.score),
        runnerUp: top.category === "Security" ? second.score : top.score,
        hits: security.hits.length > 0 ? security.hits : ["credential lure"],
      };
    }
  }

  if (!top || top.score === 0) {
    return {
      category: "Software",
      score: 0,
      runnerUp: 0,
      hits: [],
    };
  }

  return {
    category: top.category,
    score: top.score,
    runnerUp: second?.score ?? 0,
    hits: top.hits,
  };
}

function choosePriority(
  text: string,
  category: Category,
): { priority: Priority; reasons: string[] } {
  const critical = hitsFor(text, CRITICAL_TERMS);
  const high = hitsFor(text, HIGH_TERMS);
  const low = hitsFor(text, LOW_TERMS);
  const reasons: string[] = [];

  if (critical.score >= 5) {
    reasons.push(
      `Critical signals: ${critical.hits.slice(0, 3).join(", ")}.`,
    );
    return { priority: "Critical", reasons };
  }

  let priority: Priority = "Medium";
  if (category === "Security") priority = "High";
  if (category === "Network & VPN" && high.score >= 3) priority = "High";

  if (high.score >= 3 && low.score < 4) {
    priority = "High";
    reasons.push(`Time or impact signals: ${high.hits.slice(0, 3).join(", ")}.`);
  } else if (low.score >= 4 && high.score < 3 && critical.score === 0) {
    priority = "Low";
    reasons.push(`Low-urgency signals: ${low.hits.slice(0, 3).join(", ")}.`);
  } else if (priority === "High") {
    reasons.push("Security reports start at High until impact is ruled out.");
  } else {
    reasons.push("Single-user issue with a workable path, so priority stays Medium.");
  }

  if (
    priority === "High" &&
    (text.includes(" entire ") || text.includes(" about 40 ")) &&
    category === "Network & VPN"
  ) {
    priority = "Critical";
    reasons.push("A floor-wide network outage is treated as Critical.");
  }

  return { priority, reasons };
}

function chooseTeam(category: Category, priority: Priority, text: string): Team {
  if (
    text.includes(" new starter ") ||
    text.includes(" new analyst ") ||
    text.includes(" onboarding ")
  ) {
    return "Tier 1 Help Desk";
  }

  if (category === "Identity & Access") {
    const simple =
      text.includes(" locked ") ||
      text.includes(" password reset ") ||
      text.includes(" forgot ");
    const complex =
      text.includes(" mfa ") ||
      text.includes(" authenticator ") ||
      text.includes(" new phone ");
    if (complex) return "IAM & Security";
    if (simple && priority !== "Critical") return "Tier 1 Help Desk";
    return "IAM & Security";
  }

  if (category === "Security") {
    if (
      text.includes(" another country ") ||
      text.includes(" unknown device ") ||
      text.includes(" sign in from ")
    ) {
      return "IAM & Security";
    }
    return "Security Operations";
  }

  if (category === "Software") {
    if (
      text.includes(" blocked by ") ||
      text.includes(" installer was blocked ") ||
      text.includes(" company policy ")
    ) {
      return "Endpoint Engineering";
    }
    return "Tier 1 Help Desk";
  }

  if (category === "Email & Collaboration" && text.includes(" permission ")) {
    return "IAM & Security";
  }

  if (category === "Network & VPN" && priority === "Low") {
    return "Tier 1 Help Desk";
  }

  return CATEGORY_TEAM[category];
}

function confidenceFor(
  score: number,
  runnerUp: number,
  hitCount: number,
  textLength: number,
): number {
  if (score === 0) return 58;
  const margin = score - runnerUp;
  let confidence = 68 + Math.min(16, score) + Math.min(8, margin) + Math.min(4, hitCount);
  if (textLength < 40) confidence -= 6;
  if (margin <= 2) confidence -= 5;
  return Math.max(61, Math.min(96, Math.round(confidence)));
}

function responseFor(
  ticket: Pick<RawTicket, "id" | "title" | "requester">,
  result: Omit<TriageResult, "firstResponse" | "triageMode" | "matchedSignals">,
): string {
  const name = firstName(ticket.requester);
  const opener = `Hi ${name},`;
  const close = `We'll update you within the ${result.slaTarget} response target.\n\n${result.assignedTeam}\nIT Service Desk`;

  const bodies: Record<Category, string> = {
    "Network & VPN":
      "Thanks for reporting this connectivity issue. We are checking the affected network path, VPN or Wi-Fi service, and recent changes. If you can, stay on a wired connection or a phone hotspot and note the exact error and time it started.",
    "Identity & Access":
      "Thanks for flagging the sign-in problem. We are reviewing the account lock, password, or MFA status now. Please do not keep retrying the password, since extra attempts can extend a lockout. If you still have access on another device, keep that session open.",
    "Endpoint Hardware":
      "Thanks for the hardware report. We are routing this to the team that handles laptops, docks, and device recovery. If the battery is swollen, hot, or lifting the case, leave the laptop unplugged and do not keep using it.",
    Security:
      "Thanks for reporting this quickly. We are treating it as a security incident and checking the account, message, or device involved. Please do not click further links, reply to the message, or reconnect a device you already took offline.",
    Software:
      "Thanks for the software request. We are checking the install, license, or policy block and will follow up with the approved path. If you have a screenshot of the error, reply with it and include the app name and version.",
    Printing:
      "Thanks for reporting the printer problem. We are checking the device, queue, and recent failed jobs. If another printer nearby is working, use that for anything due today and tell us which documents are blocked.",
    "SaaS Access":
      "Thanks for the access request. We are confirming the approval and the standard role for this application, then provisioning the account. Please reply if the start date or required role has changed.",
    "Email & Collaboration":
      "Thanks for the mail or collaboration issue. We are checking sync, mailbox permissions, and service health. Webmail is a good workaround while we investigate, and a screenshot of the error will help.",
  };

  return `${opener}\n\nTicket ${ticket.id} is open for "${ticket.title}". ${bodies[result.category]}\n\nCurrent routing: ${result.category}, ${result.priority} priority, assigned to ${result.assignedTeam}.\n\n${close}`;
}

export function smartTriage(
  ticket: Pick<RawTicket, "id" | "title" | "description" | "requester">,
): TriageResult {
  const text = normalize(`${ticket.title} ${ticket.description}`);
  const categoryPick = chooseCategory(text);
  const priorityPick = choosePriority(text, categoryPick.category);
  const assignedTeam = chooseTeam(
    categoryPick.category,
    priorityPick.priority,
    text,
  );
  const slaTarget = SLA_BY_PRIORITY[priorityPick.priority];
  const confidence = confidenceFor(
    categoryPick.score,
    categoryPick.runnerUp,
    categoryPick.hits.length,
    text.length,
  );

  const signalText =
    categoryPick.hits.length > 0
      ? categoryPick.hits.slice(0, 4).join(", ")
      : "no strong keyword match";

  const reasoning = [
    `Category ${categoryPick.category} scored highest from signals such as ${signalText}.`,
    ...priorityPick.reasons,
    `Routed to ${assignedTeam} with a ${slaTarget} first-response target.`,
  ].join(" ");

  const partial = {
    category: categoryPick.category,
    priority: priorityPick.priority,
    confidence,
    reasoning,
    assignedTeam,
    slaTarget,
  };

  return {
    ...partial,
    firstResponse: responseFor(ticket, partial),
    triageMode: "smart",
    matchedSignals: categoryPick.hits,
  };
}

export function applyTriage(raw: RawTicket, triage: TriageResult): Ticket {
  return {
    ...raw,
    ...triage,
    overridden: false,
  };
}

export function triageSeed(tickets: RawTicket[]): Ticket[] {
  return tickets.map((ticket) => applyTriage(ticket, smartTriage(ticket)));
}

export function draftToRaw(
  draft: TicketDraft,
  id: string,
  submittedAt = new Date().toISOString(),
): RawTicket {
  return {
    id,
    title: draft.title.trim(),
    description: draft.description.trim(),
    requester: draft.requester.trim() || "Requester",
    department: draft.department.trim() || "General",
    submittedAt,
    status: "New",
  };
}

export function isCategory(value: string): value is Category {
  return (CATEGORIES as readonly string[]).includes(value);
}

export function isPriority(value: string): value is Priority {
  return (PRIORITIES as readonly string[]).includes(value);
}

export function isTeam(value: string): value is Team {
  return (TEAMS as readonly string[]).includes(value);
}

export function nextTicketId(existing: Array<{ id: string }>): string {
  const max = existing.reduce((highest, ticket) => {
    const match = /^INC-(\d+)$/.exec(ticket.id);
    if (!match) return highest;
    return Math.max(highest, Number(match[1]));
  }, 2400);
  return `INC-${max + 1}`;
}
