# Open-Source AI Virtual Assistant

[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-blue.svg)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-16+-black.svg)](https://nextjs.org/)
[![Tests](https://img.shields.io/badge/Tests-164%2F164%20Passing-emerald.svg)](tests/)
[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)

An **evidence-driven, privacy-first, extensible, self-hostable autonomous AI Virtual Assistant**.

Unlike conversational chatbots that merely instruct humans on how to perform manual tasks, this virtual assistant understands natural-language requests, synthesizes structured inspectable execution plans, verifies permissions, and executes authorized tasks through real integrations with post-execution state verification.

> **Important Autonomous Assistant Disclaimer (Review Tool Permissions & Actions):**
> All outputs and automated tool invocations performed by `virtual-assistant`—including MCP tool calls and omnichannel replies—are **AI-assisted operational aids** provided "as is" under the Apache 2.0 License and **may be inaccurate or unintended**. Carefully review credentials, permissions, and external integrations before enabling autonomous actions.
> **AI & Automated Output Notice:** AI models and automated tools can make mistakes—outputs may be inaccurate, incomplete, outdated, or hallucinated and do not constitute financial, investment, accounting, tax, legal, or other professional advice. Always verify results independently with a qualified professional before acting or relying on them.
> **No Liability (Use at Your Own Risk):** Neither the author nor any contributors shall be held liable for any direct, indirect, incidental, consequential, financial, or other damages, losses, penalties, or decisions arising from the use of or reliance on this software or its outputs.

---

## The Ultimate Goal: Complete Replacement of a Paid Human Assistant

The explicit mission and ultimate goal of this application is to **completely replace the job of a full-time paid human Executive Assistant (EA) / Personal Assistant (PA)** ($50,000–$100,000/year value):

1. **Inbox Zero & Email Management**: Triaging communications, separating urgent inquiries from records, and drafting in-voice responses.
2. **Calendar Mastery & Gatekeeping**: Guarding focus time, finding open meeting slots with 15-minute buffers, and resolving scheduling conflicts via Google Calendar v3.
3. **Meeting Intelligence & Preparation**: Compiling strategic briefing dossiers (attendee bios, VIP status, email threads, talking points) before calls.
4. **Post-Meeting Note Processing**: Ingesting messy notes, extracting action items into task tracking systems, and drafting follow-up recaps for attendees.
5. **Travel & Itinerary Coordination**: Scanning confirmations, building day-by-day flight and hotel itineraries with packing tips, and syncing to calendar.
6. **Executive CRM & Relationship Cadence**: Monitoring VIP contacts and alerting the executive when relationship follow-ups are overdue.
7. **Expense & Receipt Management**: Aggregating spend by category (software, travel, meals, office), parsing PDF/image receipts via OCR, and verifying receipts against transactions.
8. **Proactive Daily Routines**: Running Morning Kickoffs, Evening Wrap-Ups (task rollover audits), and Weekly Executive Audits without waiting to be prompted.
9. **Zero-Trust Safety & Authorization**: Enforcing server-side policy gates, human confirmation for bulk or consequential actions, and immutable audit logs.
10. **Omnichannel Mobile Gateway**: Ingesting requests from Telegram, WhatsApp, Slack, SMS, and browser voice memos; issuing remote inline approval buttons.

For a full breakdown of what is implemented versus the long-term vision, see the [Strategic Product Roadmap](ROADMAP.md).

---

## Core Capabilities & Current Status

| Capability | Status | Implementation Details |
| :--- | :--- | :--- |
| **Autonomous Conflict Auto-Fixer** | :white_check_mark: Verified | Auto-reschedules overlapping calendar events, fixes 15m buffer violations, flags anomalous expenses, and auto-drafts overdue VIP catch-ups (`ConflictResolverService`, `/api/assistant/conflicts/resolve`) |
| **Shadow Executive Background Drafts** | :white_check_mark: Verified | Proactively monitors unread VIP emails and prepares in-voice drafts before being asked, with Telegram inline approval buttons (`appr_shadow:` / `disc_shadow:`) and dashboard cards (`ShadowDraftService`, `/api/assistant/shadow-drafts`) |
| **Meeting Audio Diarization & Actions** | :white_check_mark: Verified | Processes meeting audio recordings/transcripts, segments speakers, summarizes strategic decisions, saves tasks in `AppStorage`, and drafts formatted attendee recaps (`MeetingAudioService`, `/api/audio/meeting-recorder`) |
| **Multi-Calendar Federation & Masking** | :white_check_mark: Verified | Federates external personal/board calendars, syncing privacy-masked `"Busy (Personal Commitment)"` blocks to the executive calendar to prevent double-booking (`MultiCalendarFederationService`, `/api/calendar/federation`) |
| **Open-Weight Models (Ollama / vLLM)** | :white_check_mark: Verified | Local & self-hosted open-weight LLM adapter (`qwen2.5:14b`, `qwen2.5:7b`, `qwen3:8b`, `llama3.1:8b`, `llama3.3:70b`, `mistral-small:24b`, `gemma3:12b`, `gemma3:27b`), `<think>` tag stripping, JSON tool fallback, and 1-click UI `ollama pull` |
| **Proactive Conflict & Anomaly Radar** | :white_check_mark: Verified | Scans calendar overlaps, 15m buffer violations, travel-vs-meeting city mismatches, duplicate expense charges, and VIP drift (`ConflictDetectorService`, `/api/assistant/conflicts`) |
| **Multi-Agent Specialist Coordinator** | :white_check_mark: Verified | Decomposes compound multi-domain instructions across `CommsSpecialist`, `CalendarTravelSpecialist`, `FinanceLegalSpecialist`, and `ResearchMemorySpecialist` (`SpecialistCoordinatorService`) |
| **Outbound Event Webhook Bus & Exports** | :white_check_mark: Verified | HMAC-SHA256 signed outbound webhook triggers (`/api/webhooks/outbound` for n8n/Zapier/Make), `Cmd+K` Command Palette, and CSV/Markdown expense ledger exports (`/api/expenses/export`) |
| **Streaming SSE & Live Step Progress** | :white_check_mark: Verified | Real-time `text/event-stream` SSE endpoint (`/api/assistant/chat/stream`) emitting `plan_created`, `step_started`, `step_completed`, `token`, and `done` events |
| **Model Context Protocol (MCP) Client** | :white_check_mark: Verified | JSON-RPC 2.0 MCP client (`MCPClientService`, `/api/integrations/mcp`) with tool discovery (`tools/list`), invocation (`tools/call`), and dynamic `ToolRegistry` registration |
| **Auto-Learning Memory & SQLite Backend** | :white_check_mark: Verified | Implicit fact mining (`MemoryService.extractAndLearnFromText`) and pluggable WAL-mode SQLite storage backend (`PluggableSQLiteAdapter` via `node:sqlite`) |
| **Slack & WhatsApp Inbound/Outbound Webhooks** | :white_check_mark: Verified | Full inbound & outbound gateways (`/api/webhooks/slack`, `/api/webhooks/whatsapp`) with HMAC-SHA256 signature verification, challenge handshakes, and interactive approval buttons |
| **Post-Tool AI Synthesis Loop** | :white_check_mark: Verified | Feeds actual tool outputs back into the active LLM (`TaskPlanner.synthesizeExecutionResponse`) to generate grounded natural-language executive answers |
| **Hybrid Semantic RAG (BM25 + Vectors)** | :white_check_mark: Verified | Combines exact phrase boost, stemmed BM25 + domain synonym expansion, and cosine vector similarity (`SemanticSearchEngine`) across Memories and Drive docs |
| **Inline Action Parameter Editing** | :white_check_mark: Verified | Edit tool arguments (e.g., email recipient, subject, body, or meeting time) inline before approving paused actions (`modifiedArguments`) |
| **Memory Manager UI & JSON State Backup** | :white_check_mark: Verified | Dedicated UI tab for semantic memory browsing/CRUD (`/api/memory`), 1-click JSON snapshot export & restore (`/api/backup`), and `.ics` calendar export (`/api/calendar/ics`) |
| **Self-Healing Execution & Slack/WhatsApp Outbound** | :white_check_mark: Verified | Automatic parameter coercion, transient error retry backoff (`WorkflowExecutionEngine`), API secret masking (`••••abcd`), sliding-window rate limiting, and live Slack/WhatsApp outbound delivery |
| **Web Session Vault Lock Screen** | :white_check_mark: Verified | `HttpOnly` cookie session login (`/api/auth/session`) and lock-screen modal when `ASSISTANT_ACCESS_TOKEN` is enabled |
| **AES-256-GCM Credential Vault** | :white_check_mark: Verified | Encrypts stored API keys (`geminiApiKey`, `openaiApiKey`, `telegramBotToken`, `openWeightApiKey`) and OAuth tokens at rest using `scryptSync` + AES-256-GCM with atomic file writes |
| **Persistent Long-Term Memory** | :white_check_mark: Verified | Stores & recalls executive preferences, VIP notes, and travel habits (`memory_remember_fact` / `memory_recall_facts`) and injects them into AI planning prompts |
| **SSRF-Safe Web Research & URL Reader** | :white_check_mark: Verified | Live `web_search` and `web_read_url` tools with SSRF IP/loopback/metadata blocking and `<UNTRUSTED_WEB_PAGE>` sanitization |
| **Multi-Step Dynamic Agent Chaining** | :white_check_mark: Verified | Full JSON Schema tool declarations (`ToolRegistry.getToolJsonSchema`) and runtime `{{$prev.field}}` output-to-input step chaining |
| **Live Mobile Messaging Gateway** | :white_check_mark: Verified | Telegram bot webhook (`/api/webhooks/telegram`) with constant-time secret verification, inline buttons (`[✓ Approve]` / `[✕ Reject]`), and voice memo routing |
| **Google Calendar Live REST API** | :white_check_mark: Verified | Official Google Calendar API v3 REST endpoints, persistent OAuth 2.0 token management, Google Meet conference links, offline fallback |
| **Browser Voice & Multimodal Audio** | :white_check_mark: Verified | Direct microphone recording via `MediaRecorder`, base64 audio transcription (`/api/audio/transcribe` via Gemini Multimodal Audio), and spoken morning briefing readout via `window.speechSynthesis` |
| **Executive Voice Match & Ghostwriter** | :white_check_mark: Verified | Live LLM & deterministic in-voice email replies tailored by formality (1-5), brevity, sign-offs, and communication rules |
| **Multi-Turn Scheduling Coordinator** | :white_check_mark: Verified | Inbound email meeting negotiation, buffer enforcement, mutual open slot proposals, auto-calendar bookings |
| **Multimodal Vision & Receipt OCR Parser** | :white_check_mark: Verified | Gemini Multimodal Vision & regex extraction of merchant, date, total, VAT/tax, and line items reconciled into the expense ledger |
| **Cloud Document & Google Drive v3 Sync** | :white_check_mark: Verified | Live Google Drive API v3 document sync (`drive_sync_google_drive`), semantic search, and AI clause summarization |
| **Real-Time Flight Status Tracking** | :white_check_mark: Verified | Live AviationStack flight telemetry + itinerary fallback, gate/terminal detection, baggage carousel alerts, and automatic calendar rescheduling |
| **Autonomous Headless Scheduler** | :white_check_mark: Verified | Standalone cron daemon (`scripts/scheduler_daemon.ts`) evaluating routines without browser interaction |
| **Omnichannel Request Pipeline** | :white_check_mark: Verified | Ingestion adapter routing requests across Telegram, WhatsApp, Slack, and voice memos |
| **Mobile Approval Gate** | :white_check_mark: Verified | Out-of-band authorization tokens with remote one-tap callback execution |
| **Executive Daily Briefing** | :white_check_mark: Verified | Aggregates daily calendar schedule, urgent unread emails, stalled VIP follow-ups, due tasks, and expenses |
| **Inbox Triage & Action Items** | :white_check_mark: Verified | Classifies emails into `needs_action`, `finance_and_records`, and `low_priority` with suggested actions |
| **Smart Scheduling & Free Slots** | :white_check_mark: Verified | Computes open meeting slots during business hours (9 AM - 5 PM) with automated 15-minute buffers |
| **Meeting Intelligence & Dossiers** | :white_check_mark: Verified | Prepares briefing packets before VIP calls with attendee bios, email history, open tasks, and talking points |
| **Meeting Notes & Task Extraction** | :white_check_mark: Verified | Ingests raw meeting notes, extracts action item tasks, and drafts professional follow-up email recaps |
| **Travel & Itinerary Management** | :white_check_mark: Verified | Scans inbox for airline/hotel bookings, builds day-by-day itineraries, packing tips, and syncs calendar |
| **Proactive Automation Routines** | :white_check_mark: Verified | Morning Kickoff, Evening Wrap-Up (completed vs rollover task auditing), and Weekly Executive Audits |
| **Executive Tasks & To-Dos** | :white_check_mark: Verified | Full action item management with priority ratings, status toggling, due dates, and provenance tracking |
| **VIP Relationship CRM** | :white_check_mark: Verified | Tracks VIP relationships, communication history, meeting notes, and flags overdue follow-up cadences |
| **Conversational Planner** | :white_check_mark: Verified | Converts natural language into typed `TaskPlan` models |
| **Central Policy Engine** | :white_check_mark: Verified | Server-side risk ratings (`read`, `reversible_write`, `consequential`, `high_risk`) |
| **Approval Gates** | :white_check_mark: Verified | Explicit user confirmation required for bulk modifications & consequential send actions |
| **Protected Categories** | :white_check_mark: Verified | Protects tax, financial, receipts, and starred emails from automatic cleanup |
| **Prompt Injection Defense** | :white_check_mark: Verified | Sanitizes inputs, disarms adversarial phrases, and wraps data in `<UNTRUSTED_DATA>` boundaries |
| **Gmail Mock Sandbox** | :white_check_mark: Verified | Deterministic in-memory adapter pre-seeded with realistic test emails |
| **Gmail Live OAuth 2.0** | :white_check_mark: Verified | Official Google REST endpoints for search, trash, archive, labels, draft, and send |
| **Sandboxed File System** | :white_check_mark: Verified | Safe directory traversal containment (`data/workspace`), read, write, and move operations |
| **Durable Background Job Queue** | :white_check_mark: Verified | File-backed state persistence, restart recovery, step checkpointing, and approval pauses |
| **AI Evaluation Suite (Section 9)** | :white_check_mark: Verified | 15 benchmark tests verifying planning, ambiguity, sequencing, safety, and reporting |
| **Authoritative State Verification** | :white_check_mark: Verified | Re-queries provider state to verify mutations |
| **Production Dockerization** | :white_check_mark: Verified | Multi-stage Dockerfile, docker-compose.yml, and `/api/health` healthcheck endpoint |

---

## Quickstart

### Prerequisites
- Node.js 20+ (Node.js 22 recommended)
- npm 10+
- (Optional) Docker & Docker Compose for containerized deployment

### Local Development

```bash
# 1. Install dependencies
npm install

# 2. Run test suite (150 tests passing across 26 suites)
npm test

# 3. Start development server
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) to open the interactive executive dashboard.

---

## AI Model Providers: Open-Weight (Ollama / vLLM) & BYOK

In the **Integrations & BYOK** tab (or via `.env`), you can switch between four model backends at any time:

1. **Open-Weight Local Models (`open_weight` via Ollama / vLLM)**:
   - Runs 100% locally with zero API cost and full data privacy via `http://localhost:11434/v1` (or custom vLLM / OpenRouter / Groq endpoint).
   - Built-in selectable model presets in [`src/lib/ai/openweight.ts`](src/lib/ai/openweight.ts):
     - **`qwen2.5:14b`** *(Recommended Default · ~9.0 GB VRAM/RAM)* — Best local tool-calling accuracy across all 36+ registered tools.
     - **`qwen2.5:7b`** *(~4.7 GB VRAM/RAM)* — Fast tool calling for laptops and 8 GB GPUs.
     - **`qwen3:8b`** *(~5.2 GB VRAM/RAM)* — Hybrid chain-of-thought reasoning (`<think>` auto-stripped) + tool calling.
     - **`llama3.1:8b`** *(~4.9 GB VRAM/RAM)* & **`llama3.3:70b`** *(~42 GB VRAM / Hosted)* — Meta Llama 3 instruct family.
     - **`mistral-small:24b`** *(~14 GB VRAM/RAM)* — High-precision structured JSON & executive ghostwriting.
     - **`gemma3:12b`** *(~8.1 GB VRAM/RAM)* & **`gemma3:27b`** *(~17 GB VRAM/RAM)* — Multimodal vision & executive writing with automatic fallback JSON tool-call extraction.
   - Includes live Ollama daemon health checks and a **1-click "Pull Model in Ollama"** button right in the web UI (`/api/integrations/ollama`).
2. **Google Gemini BYOK (`gemini`)**: Uses `gemini-2.5-flash` for planning, multimodal audio transcription, and vision receipt OCR.
3. **OpenAI-Compatible BYOK (`openai`)**: Supports OpenAI (`gpt-4o-mini` / `gpt-4o`), Groq, Together, or OpenRouter.
4. **Deterministic Mock (`mock`)**: Zero-cost offline test double for deterministic CI/CD verification.

### Benchmarks & MCP Tool Pack Guides
- **Ollama / vLLM Model Benchmark Matrix & Hardware Sizing:** See [`docs/MODEL_BENCHMARK_MATRIX.md`](docs/MODEL_BENCHMARK_MATRIX.md) for 16 GB / 24 GB / 48 GB / 80 GB VRAM sizing tables, Ollama vs vLLM crossover guidance, and run `npm run benchmark:mock` (offline CI) or `npm run benchmark` (live Ollama/vLLM).
- **MCP Tool Pack Guides & Validated Presets:** See [`docs/MCP_TOOL_PACK_GUIDES.md`](docs/MCP_TOOL_PACK_GUIDES.md) and [`config/mcp-packs/`](config/mcp-packs/) for ready-to-use Productivity/DevOps, Security/Audit (`@adamblansett/ai-security-brain-mcp`, `vibe-audit`, `env-guard-mcp`), Database/Backend (`ai-dba-mcp`, `pg-migration-guard-mcp`), and AI Workforce (`ai-workforce-mcp`) presets with security boundaries and HITL policies.

---

## Production Deployment & Docker

Deploy self-hosted with Docker Compose:

```bash
# 1. Prepare environment
cp .env.example .env
nano .env

# 2. Build and launch services in background
docker-compose up --build -d

# 3. (Optional) Pull the default open-weight model inside the bundled Ollama container
docker exec -it virtual_assistant_ollama ollama pull qwen2.5:14b

# 4. Verify health status
curl -s http://localhost:3000/api/health | jq .
```

Docker Compose runs three synchronized services:
1. `virtual-assistant-web`: The Next.js 16 Web Dashboard and API routes on port 3000.
2. `virtual-assistant-scheduler`: The headless background daemon evaluating recurring morning kickoffs, evening wrap-ups, and weekly audits.
3. `ollama`: Local open-weight model server on port 11434 with persistent model weights stored in the `ollama_data` volume.

---

## Testing & Quality Assurance

```bash
# Run unit, integration, evals, and E2E suites
npm test

# Run strict TypeScript typechecking
npx tsc --noEmit

# Run ESLint validation
npm run lint

# Production Next.js build
npm run build
```

---

## ⚖️ Legal Disclaimer & Limitation of Liability

### 1. "AS IS" and Express Warranty Disclaimer
This software, documentation, automated conversational planning engine, email ghostwriter, calendar coordinator, expense reconciler, and background scheduler are provided on an **"AS IS"** and **"AS AVAILABLE"** basis, **WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND**, either express, implied, statutory, or otherwise. To the maximum extent permitted by applicable law, the author, copyright holders, and contributors expressly disclaim all warranties, including but not limited to implied warranties of merchantability, fitness for a particular purpose, title, quiet enjoyment, accuracy, and non-infringement.

### 2. Autonomous Action & Third-Party Service Side Effects
- **Live System Mutations:** This application integrates with live external APIs and services (including Google Workspace, Gmail API, Google Calendar API v3, Telegram, WhatsApp, Slack, and cloud storage). Autonomous, scheduled, or user-prompted execution can send live emails, delete/trash messages, create, update, or cancel calendar appointments, modify contact databases, reconcile financial ledgers, and modify local or cloud files.
- **User Oversight Mandate:** The user assumes sole and exclusive responsibility for supervising, configuring, and verifying all actions executed by the assistant, setting appropriate policy safety gates (e.g., `consequential` / `high_risk` approval requirements), and monitoring OAuth permission scopes.
- **No Liability for Operational Side Effects:** The author and contributors accept zero responsibility or liability for lost, archived, or deleted emails; missed meetings; cancelled calendar events; erroneous ghostwritten communications; leaked confidential information; scheduling conflicts; or damaged business or personal relationships resulting from assistant actions.

### 3. Generative AI Non-Determinism & Hallucinations
- The conversational planner, executive briefing generator, ghostwriter, meeting dossier compiler, and document summarizer rely on large language models (LLMs). LLMs are inherently non-deterministic, probabilistic, and capable of generating inaccurate, fabricated (hallucinated), misleading, or outdated information.
- Outputs, briefing dossiers, flight telemetry, and drafted messages must **always** be reviewed by a human before relying on them or sending them to third parties.

### 4. Not Certified Accounting, Legal, Tax, or Medical Advice
- Expense categorization, OCR invoice parsing, and receipt aggregation are provided strictly for developer workflow convenience and do **not** constitute certified bookkeeping, accounting, auditing, or tax preparation services.
- Document search and contract clause indexing do **not** constitute legal review or legal counsel.
- Flight tracking and itinerary coordination rely on third-party APIs and do not guarantee flight schedule accuracy.

### 5. CRITICAL: NO EMERGENCY SERVICES
**THIS SOFTWARE IS NOT INTENDED, DESIGNED, LICENSED, OR AUTHORIZED FOR USE IN EMERGENCY COMMUNICATIONS, EMERGENCY SERVICES DISPATCH (SUCH AS 911, E911, 999, 112, OR PUBLIC SAFETY ANSWERING POINTS), OR LIFE-CRITICAL SYSTEMS.**

### 6. Limitation of Liability
To the maximum extent permitted by applicable law, **IN NO EVENT SHALL THE AUTHOR, COPYRIGHT HOLDERS, OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, PUNITIVE, OR CONSEQUENTIAL DAMAGES** (including, but not limited to, loss of use, data, revenue, profits, business, or goodwill; missed meetings; missed flights or travel disruptions; misrouted or deleted communications; breach of confidentiality; contract disputes; regulatory fines; or the cost of procuring substitute executive assistant services), however caused and on any theory of liability, whether in contract, strict liability, tort (including negligence or otherwise), or statute, arising in any way out of the use, reproduction, modification, distribution, or reliance upon this software, even if advised of the possibility of such damages.

### 7. Third-Party Trademarks & Non-Affiliation
All product names, logos, brands, and registered trademarks mentioned within this project (including Google, Gmail, Google Calendar, Google Meet, Telegram, WhatsApp, Meta, Slack, Next.js, Node.js, and Vitest) are the property of their respective owners. Mention of these platforms or protocols does not imply endorsement, sponsorship, or affiliation with the author.

---

## License

Licensed under the [Apache License, Version 2.0](LICENSE).

---

## Production Deployment & Custom Engineering

Need this platform deployed privately in your VPC, integrated with internal systems, or reviewed for production readiness?

- **Architecture Case Study:** [https://adamblansett.com/portfolio/virtual-assistant/](https://adamblansett.com/portfolio/virtual-assistant/)
- **Related Solution / Service:** [Private Self-Hosted AI Solutions](https://adamblansett.com/solutions/)
- **Next Steps:** [Book a free 30-minute call](https://adamblansett.com/book/) or start with a fixed-scope [48-Hour Codebase Audit ($2,500)](https://adamblansett.com/services/#codebase-audit). Size your private GPU stack with the [LLM GPU & VRAM Calculator](https://adamblansett.com/tools/llm-gpu-calculator/).
