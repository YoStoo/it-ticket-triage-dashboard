# Ticket Triage

**Live demo:** [https://ticket-triage.apps.grok.bot](https://ticket-triage.apps.grok.bot)

Ticket Triage is an auto-sorting IT help desk dashboard by Shervin Wilkinson, an aspiring IT and AI engineer.

Help desk queues fill up with VPN drops, password lockouts, swollen laptop batteries, phishing reports, printer failures, and access requests. Someone still has to read each ticket, decide how urgent it is, send it to the right team, and write a first reply. This app does that first pass automatically, so a technician can start from a sorted queue instead of a blank inbox.

## What the app does

- Ships with 24 realistic sample tickets covering VPN and Wi-Fi outages, Active Directory lockouts, MFA problems, laptop hardware, phishing, software installs, printers, and SaaS access.
- Sorts every ticket with a category, priority, confidence score, triage reasoning, assigned team, SLA target, and a ready-to-send first response.
- Lets you submit a new ticket, or click a quick example, and watch it get sorted.
- Supports CSV import for batch sorting and CSV export of the triaged queue.
- Shows KPI cards, category / priority / team charts, search, and filters.
- Opens a ticket detail panel where you can change status, copy the draft reply, or override category and priority.
- Includes a light and dark mode toggle. The first visit follows the system preference, and a later choice is remembered in the browser.

The sample tickets are fictional workplace examples. They are not real employee records.

## Smart Triage vs optional Live LLM mode

**Smart Triage** is the default. It needs no API key, so the demo works immediately.

It is a weighted classifier:

1. The title and description are normalized to lowercase words.
2. Each category has a list of phrases with weights. `vpn` and `wi-fi` score Network & VPN. `mfa` and `active directory` score Identity & Access. `paper jam` scores Printing. The highest score wins.
3. A few safety rules override a close score. A clicked credential lure is treated as Security. A general new-starter setup is treated as Identity & Access.
4. Priority starts from impact language. Ransomware, a swollen battery, a floor-wide Wi-Fi outage, or a sign-in from another country becomes Critical. A same-day customer demo, a dead laptop, or a stuck print queue before a deadline becomes High. Requests that can wait become Low. Everything else stays Medium.
5. The team follows the category, with a few exceptions. A simple password lockout goes to Tier 1 Help Desk. An MFA loop goes to IAM & Security. A policy-blocked Windows install goes to Endpoint Engineering.
6. The SLA comes from priority: 15 minutes, 1 hour, 4 business hours, or 1 business day.
7. Confidence rises when the winning category has strong phrase matches and a clear lead over the runner-up.
8. The first response is filled from a category template, using the requester's first name, the ticket id, safe next steps, and the assigned team.

**Live LLM mode** is optional. It can send the same ticket to Gemini, OpenAI, or an OpenAI-compatible endpoint such as a local Ollama server, and asks for the same fields. If no key is set, the model is unavailable, or the response is invalid, the app stays on Smart Triage and says so on the ticket.

## Run it locally

You need Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

To check the sample queue against the expected Smart Triage results:

```bash
npx tsx scripts/check-triage.mjs
```

Production build:

```bash
npm run build
npm start
```

## Optional local Live LLM setup

Smart Triage needs no key. To try Live LLM mode on your own machine, set one of these environment variables before starting the app:

```bash
GEMINI_API_KEY=your-gemini-key
OPENAI_API_KEY=your-openai-key
```

Optional settings:

```bash
LLM_PROVIDER=gemini
LLM_MODEL=gemini-2.5-flash
OPENAI_BASE_URL=https://api.openai.com/v1
```

For a local Ollama server:

```bash
LLM_PROVIDER=compatible
OPENAI_BASE_URL=http://127.0.0.1:11434
LLM_MODEL=llama3.1
```

You can also open Settings in the dashboard, switch to Live LLM, and paste a key for the current browser session. The key stays in session storage and is sent only to this app's triage route. It is not bundled into the page.

## CSV format

Import columns:

```csv
title,description,requester,department
```

`subject` and `body` are accepted as aliases for `title` and `description`. A sample file is at `public/sample-tickets.csv`.

Export includes the original ticket fields plus category, priority, confidence, team, SLA, reasoning, and the first response draft.

## Project layout

- `lib/classifier.ts` — Smart Triage rules, routing, and response drafts
- `lib/seed.ts` — sample queue and quick examples
- `lib/server/llm.ts` — optional Gemini, OpenAI, and compatible model calls
- `components/dashboard.tsx` — queue, filters, import, and ticket detail
- `app/api/triage/route.ts` — live triage endpoint with Smart Triage fallback

## Why this project

The goal is a working IT operations tool that shows both service-desk judgment and practical automation: classify the request, set urgency, route it, and draft the first reply a person can actually send.
