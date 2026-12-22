import { QUICK_EXAMPLES, SEED_TICKETS } from "../lib/seed.ts";
import { draftToRaw, smartTriage } from "../lib/classifier.ts";

const expected = {
  "INC-2401": ["Network & VPN", "High", "Network Ops"],
  "INC-2402": ["Network & VPN", "Critical", "Network Ops"],
  "INC-2403": ["Identity & Access", "Medium", "Tier 1 Help Desk"],
  "INC-2404": ["Identity & Access", "High", "IAM & Security"],
  "INC-2405": ["Endpoint Hardware", "Critical", "Endpoint Engineering"],
  "INC-2406": ["Endpoint Hardware", "Medium", "Endpoint Engineering"],
  "INC-2407": ["Security", "High", "Security Operations"],
  "INC-2408": ["Security", "Critical", "IAM & Security"],
  "INC-2409": ["Software", "Low", "Tier 1 Help Desk"],
  "INC-2410": ["Software", "Medium", "Endpoint Engineering"],
  "INC-2411": ["Printing", "Low", "Tier 1 Help Desk"],
  "INC-2412": ["Printing", "High", "Tier 1 Help Desk"],
  "INC-2413": ["SaaS Access", "Medium", "IAM & Security"],
  "INC-2414": ["SaaS Access", "Low", "IAM & Security"],
  "INC-2415": ["Email & Collaboration", "Medium", "Tier 1 Help Desk"],
  "INC-2416": ["Email & Collaboration", "Medium", "IAM & Security"],
  "INC-2417": ["Endpoint Hardware", "High", "Endpoint Engineering"],
  "INC-2418": ["Identity & Access", "High", "Tier 1 Help Desk"],
  "INC-2419": ["Network & VPN", "High", "Network Ops"],
  "INC-2420": ["Security", "Critical", "Security Operations"],
  "INC-2421": ["Software", "Low", "Tier 1 Help Desk"],
  "INC-2422": ["Network & VPN", "High", "Network Ops"],
  "INC-2423": ["Endpoint Hardware", "High", "Endpoint Engineering"],
  "INC-2424": ["Identity & Access", "Low", "Tier 1 Help Desk"],
};

let failed = 0;
for (const ticket of SEED_TICKETS) {
  const result = smartTriage(ticket);
  const want = expected[ticket.id];
  const got = [result.category, result.priority, result.assignedTeam];
  const ok = want && want.every((value, index) => value === got[index]);
  if (!ok) {
    failed += 1;
    console.log(
      `FAIL ${ticket.id}\n  want ${want?.join(" | ")}\n  got  ${got.join(" | ")}\n  ${result.reasoning}\n  signals: ${result.matchedSignals.join(", ")}`,
    );
  } else {
    console.log(
      `OK   ${ticket.id} ${got.join(" | ")} (${result.confidence}%)`,
    );
  }
}

if (failed > 0) {
  console.error(`\n${failed} ticket(s) did not match expected triage.`);
  process.exit(1);
}

console.log(`\nAll ${SEED_TICKETS.length} seed tickets matched.`);

for (const example of QUICK_EXAMPLES) {
  const result = smartTriage(draftToRaw(example, "INC-TEST"));
  console.log(
    `EX   ${example.label}: ${result.category} | ${result.priority} | ${result.assignedTeam} (${result.confidence}%)`,
  );
}
