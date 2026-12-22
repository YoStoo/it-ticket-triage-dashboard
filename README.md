# Ticket Triage

Ticket Triage is an auto-sorting IT help desk dashboard built by Shervin Wilkinson, an aspiring IT and AI engineer.

Help desk queues fill up with VPN drops, password lockouts, swollen laptop batteries, phishing reports, printer failures, and access requests. Someone still has to read each ticket, decide how urgent it is, send it to the right team, and write a first reply. This app does that first pass automatically so a technician can start from a sorted queue instead of a blank inbox.

## What the demo includes

- 24 realistic sample tickets covering VPN and Wi-Fi outages, Active Directory lockouts, MFA problems, laptop hardware, phishing, software installs, printers, and SaaS access.
- Automatic sorting for every ticket: category, priority, confidence score, triage reasoning, assigned team, SLA target, and a ready-to-send first response.
- Live submission, including quick example tickets, so you can watch a new request get sorted.
- CSV import for batch sorting and CSV export of the triaged queue.
- KPI cards, category / priority / team charts, search, and filters.
- A ticket detail panel for status changes, draft copying, and manual overrides.
- Smart Triage by default, with no API key required.
- Optional Live LLM mode for Gemini, OpenAI, or an OpenAI-compatible endpoint such as a local Ollama server.

The sample tickets are fictional workplace examples. They are not real employee records.

## How the auto-sorting works

Smart Triage is the default mode. It is a weighted classifier, not a live model call, so the demo works for anyone without setup.

1. The title and description are normalized to lowercase words.
2. Each category has a list of phrases with weights. `vpn` and `wi-fi` score Network & VPN. `mfa` and `active directory` score Identity & Access. `paper jam` scores Printing. The highest score wins.
3. A few safety rules override a close score. A clicked credential lure is treated as Security. A general new-starter setup is treated as Identity & Access.
4. Priority starts from impact language. Ransomware, a swollen battery, a floor-wide Wi-Fi outage, or a sign-in from another country becomes Critical. A same-day customer demo, a dead laptop, or a stuck print queue before a deadline becomes High. Requests that can wait become Low. Everything else stays Medium.
5. The team follows the category, with a few exceptions. A simple password lockout goes to Tier 1 Help Desk. An MFA loop goes to IAM & Security. A policy-blocked Windows install goes to Endpoint Engineering.
6. The SLA comes from priority: 15 minutes, 1 hour, 4 business hours, or 1 business day.
7. Confidence rises when the winning category has strong phrase matches and a clear lead over the runner-up.
8. The first response is filled from a category template, using the requester's first name, the ticket id, safe next steps, and the assigned team.

Live LLM mode sends the same ticket to a model and asks for the same fields. If the model is unavailable, returns invalid JSON, or the request fails, the app falls back to Smart Triage and says so on the ticket.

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

## Optional Live LLM mode

Smart Triage is the default and needs no key. Publishing the app does not require an API key. To turn on Live LLM mode locally, set one of these environment variables before starting the app:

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

For a local Ollama server, use the OpenAI-compatible provider:

```bash
LLM_PROVIDER=compatible
OPENAI_BASE_URL=http://127.0.0.1:11434
LLM_MODEL=llama3.1
```

You can also open Settings in the dashboard, switch to Live LLM, and paste a key for the current browser session. The key stays in session storage and is sent only to this app's triage route. It is not bundled into the page. A custom endpoint uses the key entered in Settings. A server key is used only for the built-in Gemini and OpenAI providers, or for an endpoint set by the owner in the environment.

A published deployment cannot call a loopback Ollama URL. Use a server environment variable for a hosted model, or run Ollama while the app is running locally.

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
- `lib/server/llm.ts` — optional Gemini / OpenAI / compatible calls
- `components/dashboard.tsx` — queue, filters, import, and ticket detail
- `app/api/triage/route.ts` — live triage endpoint with fallback

## Why this project

The goal is a working IT operations tool that shows both service-desk judgment and practical automation: classify the request, set urgency, route it, and draft the first reply a person can actually send.
