import type { RawTicket } from "./types";

export const SEED_TICKETS: RawTicket[] = [
  {
    id: "INC-2401",
    title: "VPN drops every few minutes for remote sales",
    description:
      "Six people on the remote sales team lose the corporate VPN every 10 to 15 minutes. They cannot reach Salesforce or the shared drive. This started this morning around 8:40. Restarting the client helps for a minute, then it drops again.",
    requester: "Maya Chen",
    department: "Sales",
    submittedAt: "2026-12-22T08:46:00.000Z",
    status: "New",
  },
  {
    id: "INC-2402",
    title: "Third floor Wi-Fi is down",
    description:
      "The entire third floor lost Wi-Fi about 20 minutes ago. Laptops show connected with no internet, and the conference rooms cannot join calls. Wired desks still work. About 40 people are affected and client meetings are starting.",
    requester: "Owen Blake",
    department: "Operations",
    submittedAt: "2026-12-22T09:05:00.000Z",
    status: "In Progress",
  },
  {
    id: "INC-2403",
    title: "Active Directory account locked",
    description:
      "I typed my password wrong a few times this morning and now Windows says my Active Directory account is locked. I can still use my phone. I need to get back into my laptop before standup.",
    requester: "Priya Shah",
    department: "Finance",
    submittedAt: "2026-12-22T08:12:00.000Z",
    status: "New",
  },
  {
    id: "INC-2404",
    title: "MFA prompt keeps looping on my new phone",
    description:
      "I got a new phone and Microsoft Authenticator will not approve sign-in. The MFA prompt loops and I cannot open Outlook or Teams. I have a customer demo in two hours.",
    requester: "Luis Romero",
    department: "Customer Success",
    submittedAt: "2026-12-22T09:18:00.000Z",
    status: "New",
  },
  {
    id: "INC-2405",
    title: "Laptop battery looks swollen",
    description:
      "The bottom of my laptop is bulging and the trackpad is lifting. The battery feels warm. I stopped using it and unplugged the charger. This seems unsafe.",
    requester: "Hannah Cole",
    department: "Marketing",
    submittedAt: "2026-12-22T07:55:00.000Z",
    status: "In Progress",
  },
  {
    id: "INC-2406",
    title: "Docking station will not drive external monitors",
    description:
      "My USB-C docking station powers the laptop, but both external monitors stay black. I tried different cables. I can work on the laptop screen, but it is slowing me down.",
    requester: "Nate Ibrahim",
    department: "Product",
    submittedAt: "2026-12-21T16:40:00.000Z",
    status: "Waiting",
  },
  {
    id: "INC-2407",
    title: "Suspicious payroll email asking me to sign in",
    description:
      "I received an email that looks like payroll, asking me to sign in to keep my direct deposit. The sender address is not our domain. I did not click the link, but two people on my team said they opened it.",
    requester: "Elena Voss",
    department: "Finance",
    submittedAt: "2026-12-22T08:28:00.000Z",
    status: "New",
  },
  {
    id: "INC-2408",
    title: "Alert for sign-in from another country",
    description:
      "I got a security alert that my account signed in from a country I have never visited. I am in the office right now. Please lock the session and check whether anything was accessed.",
    requester: "Chris Adeyemi",
    department: "Legal",
    submittedAt: "2026-12-22T09:31:00.000Z",
    status: "New",
  },
  {
    id: "INC-2409",
    title: "Request to upgrade to the latest macOS",
    description:
      "My Mac is still on an older macOS release. I would like to upgrade when it is convenient. Nothing is broken. I can wait until next week.",
    requester: "Sofia Alvarez",
    department: "Design",
    submittedAt: "2026-12-21T14:10:00.000Z",
    status: "New",
  },
  {
    id: "INC-2410",
    title: "Windows blocked the approved design tool install",
    description:
      "I tried to install the approved design application on my Windows 11 laptop and the installer was blocked by company policy. I need it for a project due Friday.",
    requester: "Jonah Ellis",
    department: "Design",
    submittedAt: "2026-12-22T10:02:00.000Z",
    status: "New",
  },
  {
    id: "INC-2411",
    title: "Paper jam on the second floor printer",
    description:
      "The second floor printer has a paper jam. I cleared the tray once and it jammed again. Other printers on the floor are working.",
    requester: "Amira Hassan",
    department: "People Ops",
    submittedAt: "2026-12-22T09:44:00.000Z",
    status: "New",
  },
  {
    id: "INC-2412",
    title: "Print queue stuck before contract deadline",
    description:
      "The legal team's print queue is stuck and nothing has printed for an hour. They need signed contracts printed before 3pm today. Restarting the printer did not help.",
    requester: "Ben Carter",
    department: "Legal",
    submittedAt: "2026-12-22T10:15:00.000Z",
    status: "In Progress",
  },
  {
    id: "INC-2413",
    title: "Salesforce access for a new hire",
    description:
      "A new account executive starts next Monday and needs Salesforce access with the standard sales role. Their manager approved the request. Please provision access before their first day.",
    requester: "Riley Nguyen",
    department: "Sales",
    submittedAt: "2026-12-21T18:22:00.000Z",
    status: "New",
  },
  {
    id: "INC-2414",
    title: "Slack guest access for a vendor",
    description:
      "We need a Slack guest account for a design vendor for the next two weeks. Not urgent, but please set it up before Thursday's workshop.",
    requester: "Keiko Tanaka",
    department: "Design",
    submittedAt: "2026-12-21T13:05:00.000Z",
    status: "Waiting",
  },
  {
    id: "INC-2415",
    title: "Outlook is not syncing new mail",
    description:
      "Outlook on my Windows laptop stopped syncing this morning. New messages show on my phone but not on the desktop app. I can use webmail as a workaround.",
    requester: "Marcus Hill",
    department: "Support",
    submittedAt: "2026-12-22T08:58:00.000Z",
    status: "New",
  },
  {
    id: "INC-2416",
    title: "Need access to the support shared mailbox",
    description:
      "I joined the support team and need permission to open the support shared mailbox in Outlook. My manager approved it. I can still do my other work.",
    requester: "Dana Brooks",
    department: "Support",
    submittedAt: "2026-12-21T11:30:00.000Z",
    status: "New",
  },
  {
    id: "INC-2417",
    title: "Laptop blue screens and will not boot",
    description:
      "My laptop shows a blue screen during startup and never reaches the login screen. I have a client presentation this afternoon and no spare machine.",
    requester: "Victor Lang",
    department: "Sales",
    submittedAt: "2026-12-22T07:40:00.000Z",
    status: "In Progress",
  },
  {
    id: "INC-2418",
    title: "Password reset for a contractor",
    description:
      "A contractor forgot their password and cannot sign in. Their Active Directory account is not locked, they just need a password reset. They start a shift in an hour.",
    requester: "Grace Okonkwo",
    department: "Operations",
    submittedAt: "2026-12-22T09:50:00.000Z",
    status: "New",
  },
  {
    id: "INC-2419",
    title: "Boardroom Zoom display is offline",
    description:
      "The Zoom Rooms display in the main boardroom is offline and cannot connect to the meeting. The leadership meeting starts in 30 minutes and remote attendees cannot be shown on the screen.",
    requester: "Helen Park",
    department: "Executive Office",
    submittedAt: "2026-12-22T10:22:00.000Z",
    status: "New",
  },
  {
    id: "INC-2420",
    title: "Files renamed and a ransom note on the shared drive",
    description:
      "Several files on the finance shared drive were renamed with a strange extension, and there is a text file that looks like a ransom note. I disconnected the laptop from the network. Please treat this as urgent.",
    requester: "Samuel Ortiz",
    department: "Finance",
    submittedAt: "2026-12-22T10:36:00.000Z",
    status: "New",
  },
  {
    id: "INC-2421",
    title: "Adobe Creative Cloud license request",
    description:
      "I need an Adobe Creative Cloud license for occasional mockups. I am not blocked today and can keep using the current tools.",
    requester: "Ivy Morgan",
    department: "Marketing",
    submittedAt: "2026-12-21T15:48:00.000Z",
    status: "New",
  },
  {
    id: "INC-2422",
    title: "Corporate Wi-Fi certificate expired",
    description:
      "Several laptops cannot join the corporate Wi-Fi and show a certificate error. Guest Wi-Fi still works. This started after the weekend and is affecting people as they arrive.",
    requester: "Noah Feldman",
    department: "IT",
    submittedAt: "2026-12-22T08:05:00.000Z",
    status: "In Progress",
  },
  {
    id: "INC-2423",
    title: "BitLocker recovery key needed",
    description:
      "My laptop is asking for a BitLocker recovery key after a BIOS update. I cannot get to Windows. I have the device with me.",
    requester: "Aisha Rahman",
    department: "Research",
    submittedAt: "2026-12-22T09:12:00.000Z",
    status: "New",
  },
  {
    id: "INC-2424",
    title: "Laptop and accounts for a new starter",
    description:
      "A new analyst starts in two weeks and needs a laptop, email account, and standard software. Their manager submitted the onboarding form. Please schedule the setup.",
    requester: "Tomás Rivera",
    department: "People Ops",
    submittedAt: "2026-12-21T17:16:00.000Z",
    status: "New",
  },
];

export const QUICK_EXAMPLES: Array<{
  label: string;
  title: string;
  description: string;
  requester: string;
  department: string;
}> = [
  {
    label: "VPN outage",
    title: "Remote team cannot stay connected to VPN",
    description:
      "The support team working from home keeps getting disconnected from the VPN. Shared folders and the ticketing tool drop every few minutes. This is affecting the whole remote queue.",
    requester: "Jordan Hale",
    department: "Support",
  },
  {
    label: "Phishing click",
    title: "I clicked a link in a fake invoice email",
    description:
      "An email that looked like a vendor invoice asked me to sign in. I clicked the link and entered my password before I realized the page was not ours. Please secure the account.",
    requester: "Casey Nguyen",
    department: "Finance",
  },
  {
    label: "Printer deadline",
    title: "Front desk printer is down before visitor packets",
    description:
      "The front desk printer shows an error and will not print. We need visitor packets printed in the next hour. The spare printer on this floor is also offline.",
    requester: "Morgan Ellis",
    department: "Facilities",
  },
  {
    label: "SaaS access",
    title: "Need Jira access for a contractor starting today",
    description:
      "A contractor starts today and needs Jira access to the engineering project. Their manager approved the request. They cannot begin assigned work without it.",
    requester: "Alex Kim",
    department: "Engineering",
  },
];
