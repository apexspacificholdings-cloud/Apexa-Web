# Apex Pacific Holdings — AI Sales Automation & Human Agent Conversation Intelligence

**Document Type:** Technical Analysis & Phased Implementation Blueprint *(Analysis & Planning Only — Zero Code / DB Changes)*  
**Repository Analyzed:** `E:\ApexaHoldings\apex`  
**Target Markets:** India, UAE / Dubai, Thailand, Australia, Malaysia, Georgia  

> [!IMPORTANT]
> **Strict Non-Modification Notice:** No source files, `package.json` dependencies, `.env` variables, database schemas, or migrations were modified during this analysis. Every finding is grounded in the actual repository source code. No secret values are exposed in this document.

---

## 1. Existing Project Understanding

Apex Pacific Holdings is a **production Next.js 15 (App Router) + React 19 + TypeScript + PostgreSQL + Prisma 6.19.3** real estate platform with three distinct portals backed by a single database and Cloudflare R2 object storage:

- **Public Website (`src/app/(public)/*`)** — Multi-country portfolio showcase (`/collection/[country]/[slug]`), launches, services, insights, and enquiry submission (`/api/enquiries`).
- **Admin Dashboard & CRM (`src/app/(admin)/*`)** — Full RBAC-protected management for properties, countries, services, deals, financial adjustments, enquiries, leads, agents, security vault documents, analytics, and Apex AI Knowledge Base/Usage.
- **Agent Portal (`src/app/(agent)/*`)** — Authenticated portal for remote sales agents covering KYC verification (`/agent/verify-profile`), assigned leads CRM (`/agent/leads/[id]`), All Projects (`/agent/projects`), property submissions (`/agent/properties/new`), commissions (`/agent/commissions`), documents vault (`/agent/documents`), notifications, support (`/agent/messages`), and Apex AI assistants.

### Key Architectural Highlights Found in Code

| Layer | Actual Implementation in Repo |
|---|---|
| **Framework & Runtime** | Next.js `^15.1.7`, React `^19.0.0`, pnpm `10.17.1`, `tsx` for scripts/tests ([package.json](file:///E:/ApexaHoldings/apex/package.json)) |
| **Database & Vector Search** | PostgreSQL with **pgvector** (`Unsupported("vector(768)")` in `KnowledgeChunk` and `PropertyImageEmbedding`) ([schema.prisma](file:///E:/ApexaHoldings/apex/prisma/schema.prisma#L1024-L1198)) |
| **CRM & Lead Pipeline** | Rich `Lead`, `LeadPropertyInterest`, `LeadFollowUp`, `LeadCommunication`, `Enquiry`, `EnquiryReply`, `Deal`, `DealFinancialAdjustment` models ([schema.prisma](file:///E:/ApexaHoldings/apex/prisma/schema.prisma#L483-L949)) |
| **Multi-Currency** | `SupportedCurrency`, `ExchangeRate`, `PropertyValuationSnapshot`, plus `src/lib/fx.ts`, `src/lib/currency.ts`, `src/lib/priceParser.ts` |
| **Auth & RBAC** | Cookie/JWT sessions via `jose` (`src/lib/auth.ts`, `src/lib/agent/agentAuth.ts`), granular `AdminRole`/`AdminPermission`/`RolePermission` ([rbac.ts](file:///E:/ApexaHoldings/apex/src/lib/rbac.ts)), `AdminActivityLog`, AES-256-GCM encryption (`src/lib/vaultCrypto.ts`) |
| **AI Infrastructure** | LangChain (`@langchain/core`, `google-genai`, `groq`, `openai`, `textsplitters`), provider router (`src/lib/ai/modelFactory.ts`), structured invocation with caching (`src/lib/ai/invoke.ts`, `src/lib/ai/cache.ts`), direct Gemini `batchEmbedContents` with retry/backoff (`src/lib/ai/embeddings.ts`), RAG engine (`src/lib/ai/ragEngine.ts`), CRM context builder (`src/lib/ai/crmRag.ts`), reusable tool registry (`src/lib/ai/tools.ts`), guardrails (`src/lib/ai/guardrails.ts`), rate limiting (`src/lib/ai/rateLimit.ts`), observability (`src/lib/ai/observability.ts`) |
| **Storage (Cloudflare R2)** | S3-compatible R2 client (`src/lib/r2.ts`) + isolated private presigned upload/verify/view architecture (`ai-staging/`, `ai-verified/`, `ai-kb/`) ([r2Attachments.ts](file:///E:/ApexaHoldings/apex/src/lib/ai/r2Attachments.ts)) |
| **WhatsApp Integration** | Existing Meta WhatsApp Business Cloud API sender & webhook handler with HMAC-SHA256 verification, status updates, and inbound enquiry correlation ([whatsapp.ts](file:///E:/ApexaHoldings/apex/src/lib/whatsapp.ts), [route.ts](file:///E:/ApexaHoldings/apex/src/app/api/webhooks/whatsapp/route.ts)) |
| **Email & Consent** | Nodemailer SMTP (`src/lib/email.ts`) + DPDP consent withdrawal JWT flow (`src/lib/consent-dpdp.ts`, `/api/consent/request`, `/api/consent/withdraw`) |
| **Background Queue Pattern** | No Redis/BullMQ/Inngest installed. Instead, the repo already uses a **durable PostgreSQL lease/retry job queue** pattern on `PropertyImageEmbedding` (`status`, `attempts`, `maxAttempts`, `nextRunAt`, `lockedAt`, `lockedBy`, `leaseExpiresAt`, `lastError`) ([schema.prisma](file:///E:/ApexaHoldings/apex/prisma/schema.prisma#L1180-L1197)) |

---

## 2. Existing Functionality Reuse Matrix

| Capability | Status | Existing File(s) / Module(s) | Reuse / Action Needed |
|---|---|---|---|
| **Lead CRM, Assignment, Follow-Ups, Deals** | **Already implemented** | `Lead`, `LeadPropertyInterest`, `LeadFollowUp`, `LeadCommunication`, `Deal` | Reuse directly; add AI ownership/handover & call metadata fields |
| **RBAC & Admin/Agent Auth** | **Already implemented** | `src/lib/rbac.ts`, `src/lib/auth.ts`, `src/lib/agent/agentAuth.ts`, `src/lib/ai/auth.ts` | Add new call-monitoring permissions (`CALLS:*`, `AI_SALES:*`) |
| **PGVector RAG & Scoped Knowledge Base** | **Already implemented** | `src/lib/ai/ragEngine.ts`, `src/lib/ai/crawler.ts`, `src/lib/ai/embeddings.ts`, `KnowledgeChunk` | Reuse `CLIENT`/`AGENT`/`ADMIN` scopes; add structured property-match SQL filter |
| **AI Tool Definitions (`search_kb`, `get_lead_context`, `web_search_project`)** | **Already implemented** | [tools.ts](file:///E:/ApexaHoldings/apex/src/lib/ai/tools.ts) | Extend with `search_properties_sql`, `schedule_viewing`, `handoff_to_human_agent` |
| **Private R2 Upload/View Pipeline** | **Already implemented** | [r2Attachments.ts](file:///E:/ApexaHoldings/apex/src/lib/ai/r2Attachments.ts) | Add `call-recordings/` private prefix & short-lived signed GET for managers |
| **AI Guardrails, Rate Limit & Audit Logging** | **Already implemented** | `guardrails.ts`, `rateLimit.ts`, `observability.ts`, `AiAuditLog` | Reuse across all AI Sales & QA evaluation jobs |
| **Durable Postgres Job Queue Pattern** | **Already implemented** | `PropertyImageEmbedding` queue columns | Clone pattern into `CallProcessingJob` & `AiFollowUpJob` |
| **Multi-Currency Conversion** | **Already implemented** | `ExchangeRate`, `src/lib/fx.ts`, `src/lib/currency.ts` | Reuse for live budget matching across AED/USD/INR/THB/MYR/AUD/GEL |
| **DPDP Consent Token & Withdrawal** | **Partially implemented** | [consent-dpdp.ts](file:///E:/ApexaHoldings/apex/src/lib/consent-dpdp.ts) | Extend into multi-country `ConsentRecord` & recording disclosure policy |
| **WhatsApp Business Cloud API** | **Partially implemented** | [whatsapp.ts](file:///E:/ApexaHoldings/apex/src/lib/whatsapp.ts), `/api/webhooks/whatsapp` | Env vars unset; webhook dedup uses in-memory `Set` (must move to DB); must link inbound replies to `Lead` + AI Sales orchestrator & support approved templates |
| **Email (SMTP)** | **Already implemented** | [email.ts](file:///E:/ApexaHoldings/apex/src/lib/email.ts) | Reuse for AI follow-up drafts/notifications & viewing confirmations |
| **Agent Notifications & Activity Logs** | **Already implemented** | `AgentNotification`, `AdminActivityLog` | Reuse for hot-lead handovers & recording playback audit events |
| **Analytics & Reporting** | **Partially implemented** | `/api/admin/leads/reports`, `/api/admin/analytics/*`, `/api/admin/apex-ai/usage` | Add AI conversion funnel & agent call performance dashboards |
| **Structured Property Sales Metadata** | **Requires modification** | `Property` in `schema.prisma` | Currently lacks structured `developerName`, `handoverDate`, `paymentPlanJson`, `amenities`, `availabilityStatus`, `unitCount` (AI must not guess these!) |
| **Website Public AI Sales Chat Widget** | **Not implemented** | Only `AGENT` chat exists today | Build public `/api/public/ai/chat` + floating concierge UI with `CLIENT` scope |
| **Cloud Telephony / Browser VoIP Dialer** | **Requires external integration** | None found in repo | Integrate Twilio Voice SDK (or regional SIP/provider) + webhook handler |
| **Call Recording + STT + Diarization** | **Requires external integration** | None found in repo | Store audio in private R2; transcribe via Deepgram Nova-3 batch (`diarize=true`) |
| **AI Conversation QA & Coaching Engine** | **Not implemented** | None found in repo | Build post-call structured extraction via `invoke.ts` (`generateStructured`) |
| **Real-Time AI Voice Agent (Outbound/Inbound)** | **Requires external integration** | None found in repo | Phase 4+ optional integration (Twilio Media Streams + Voice AI stack) |
| **Distributed Queue / Cron Scheduler** | **Not implemented** | Only in-process patterns exist | Add VPS cron worker script calling Postgres lease-locked job processor |

---

## 3. Feature Architecture

Both systems share the **existing Apex PostgreSQL + pgvector database, Cloudflare R2 private storage, LangChain AI gateway, and RBAC layer** as modular additions inside the existing CRM.

```mermaid
flowchart TD
    subgraph Channels["External Customer & Agent Channels"]
        WEB["Website Chat Widget"]
        WA["WhatsApp Business API"]
        EMAIL["Email (SMTP / Inbound)"]
        VOICE_AI["AI Voice Calls (Phase 4+)"]
        VOIP["Company Cloud Telephony (Browser / SIP Dialer)"]
    end

    subgraph ApexAPI["Apex Next.js API & Webhooks"]
        PUB_AI["/api/public/ai/chat"]
        WA_WH["/api/webhooks/whatsapp"]
        TEL_WH["/api/webhooks/telephony"]
        SALES_ORCH["AI Sales Orchestrator"]
        CALL_SVC["Call Recording & Ingestion Service"]
    end

    subgraph Workers["Postgres-Backed Worker (Lease/Retry)"]
        FU_JOB["AiFollowUpJob Worker"]
        CALL_JOB["CallProcessingJob Worker"]
        STT["Deepgram Nova-3 STT + Diarization"]
        QA_LLM["AI Summary, Fact-Check & Coaching (invoke.ts)"]
    end

    subgraph Core["Existing Apex Infrastructure"]
        PG[("PostgreSQL + pgvector")]
        R2[("Cloudflare R2 (Private Prefix)")]
        AI_GW["AI Gateway (modelFactory, guardrails, observability)"]
        CRM["Existing Admin & Agent CRM"]
    end

    WEB --> PUB_AI --> SALES_ORCH
    WA --> WA_WH --> SALES_ORCH
    EMAIL --> SALES_ORCH
    VOICE_AI --> SALES_ORCH
    SALES_ORCH --> AI_GW
    SALES_ORCH --> PG
    SALES_ORCH --> CRM

    VOIP --> TEL_WH --> CALL_SVC
    CALL_SVC --> R2
    CALL_SVC --> CALL_JOB
    CALL_JOB --> STT --> R2
    STT --> QA_LLM --> AI_GW
    QA_LLM --> PG
    CRM -->|"Signed URL (120s) + Audit Log"| R2
```

### How Feature 1 (AI Sales Agent) Connects to the Existing CRM
1. **Unified Conversation Layer:** Creates/updates `Lead`, `LeadCommunication`, `AiChatSession`, and `AiChatMessage` using a single `AiConversationThread` linked to `leadId`.
2. **Zero-Hallucination Grounding:** Combines **deterministic SQL property search** (country, type, currency-converted budget via `ExchangeRate`, beds, availability) + **pgvector `CLIENT` KB search** (`KnowledgeChunk`). Every quoted price, developer, payment plan, and handover date must come from verified DB fields — otherwise the AI marks it `"Available on confirmation with our advisor"`.
3. **Structured Slot Tracking:** Continuously updates buyer qualification slots on `Lead` / `AiSalesProfile` (budget, currency, country, property type, bedrooms, purpose, timeline, payment plan).
4. **Human Handover:** When qualification score crosses threshold (or buyer asks for a human, or negotiates price/contract), flips `conversationOwner = 'HUMAN'`, creates `AgentNotification`, assigns to an available verified agent, and attaches a crisp AI handover brief inside `/agent/leads/[id]`.

### How Feature 2 (Human Agent Call Recording & Intelligence) Connects to the Existing CRM
1. **Company-Controlled Telephony Only:** Agents click-to-call (and receive calls) directly inside `/agent/leads/[id]` via a browser WebRTC softphone (`Twilio Voice SDK` / regional SIP trunk). Personal SIM calls are **explicitly out of scope** (cannot be reliably or lawfully recorded by a web CRM).
2. **Compliance-Gated Recording:** Before recording starts, the backend checks `CountryCompliancePolicy` for the destination/origin country and plays the required audio disclosure / records consent.
3. **Private R2 Storage:** Completed recording webhooks stream audio into `call-recordings/{country}/{yyyy}/{mm}/{callId}.mp3` (private bucket prefix, **never** public URLs). Playback uses `120s` presigned GET URLs modeled on `r2Attachments.ts`, writing an immutable `RecordingAccessLog` entry on every listen.
4. **Async Post-Call Pipeline:** Enqueues `CallProcessingJob` (using the same lease/retry pattern as `PropertyImageEmbedding`), runs batch STT + speaker diarization, then runs `generateStructured()` (`invoke.ts`) to extract requirements, promises, objections, fact-check claims against the `Property` DB, follow-up dates, and actionable coaching.
5. **Auto-CRM Sync:** Automatically logs a `LeadCommunication` entry (`channel: CALL`), flags missing follow-ups, and feeds the Management Conversation Intelligence Dashboard.

---

## 4. Complete Customer & Agent Workflows

### A. AI Sales Agent Workflow (Example: Dubai Investor on Website/WhatsApp)
1. **New Enquiry:** Buyer submits website form (`/collection/dubai/valia`) or sends WhatsApp message (*"Looking for a 2BR in Dubai under USD 600K for rental yield"*).
2. **Lead Correlation:** System correlates by phone/email or creates a new `Lead` (`status: NEW`, `source: WEBSITE_CONTACT` or `WHATSAPP`, `aiHandled: true`).
3. **Compliance & Welcome:** Checks consent status; sends an immediate, natural multilingual reply (disclosing AI assistant identity where required).
4. **Requirement Discovery:** Extracts `preferredCountry: Dubai`, `preferredBedrooms: 2`, `budgetMax: 600000`, `budgetCurrency: USD`, `purchasePurpose: Investment`, and asks for timeline & payment-plan preference.
5. **Verified Property Recommendation:** Queries live `Property` rows using `ExchangeRate` (`USD → AED`), filters published & unsold projects, verifies payment plan/handover fields, and presents 2–3 matching options with links.
6. **Objection Handling & Follow-Up:** Answers questions strictly from DB + `CLIENT` KB. If buyer goes silent, `AiFollowUpJob` sends a polite template/email follow-up after 24h and 72h (respecting opt-out/24h WhatsApp window).
7. **Qualification & Human Handover:** Buyer asks to schedule a video viewing this Friday. AI creates a tentative `LeadFollowUp` (`SITE_VISIT` / `MEETING`), sets `status: QUALIFIED` → `VIEWING_DISCUSSION`, assigns to a verified Dubai agent, sends `AgentNotification`, pauses AI auto-replies (`conversationOwner: HUMAN`), and displays the full transcript + summary on `/agent/leads/[id]`.
8. **Conversion:** Agent completes viewing, submits deal via existing `/api/agent/leads/[id]/submit-deal`; Admin closes it as `CONVERTED`. Funnel tracks `AI_LEAD → QUALIFIED → VIEWING → CONVERTED`.

### B. Human Agent Calling & Intelligence Workflow
1. **Agent Initiates Call:** From `/agent/leads/[id]`, verified agent clicks **Call Client**.
2. **Policy Check & Disclosure:** Backend checks `CountryCompliancePolicy` (e.g., India vs UAE vs Australia). Plays mandatory recording notice; logs `consentStatus`.
3. **Call Recording & Upload:** Telephony records dual-channel audio (Agent channel vs Customer channel for high accuracy) and hits `/api/webhooks/telephony`. Server copies recording to private R2 and deletes temporary vendor copy once verified.
4. **Transcription & Diarization:** Worker sends audio to **Deepgram Nova-3 Batch** (multilingual + dual-channel or `diarize=true`), stores timestamped `CallTranscriptSegment` rows.
5. **AI Conversation Analysis:** Worker runs `generateStructured()` against the transcript + **verified `Property` DB facts** discussed on the call to generate:
   - Executive summary & customer interest level (`HIGH`/`MEDIUM`/`LOW`).
   - Extracted requirements, objections, promised commitments, and next follow-up date.
   - **Fact-Check Flags:** e.g., agent promised *"guaranteed 12% ROI"* or quoted an outdated price vs DB `askingPriceNumeric`.
   - **Coaching Recommendations:** specific, constructive feedback tied to exact timestamps.
6. **Management Review:** Authorized manager opens `/admin/calls`, filters by agent/country/interest/risk flag, reads synced timestamped transcript, plays original audio (logged to `RecordingAccessLog`), and reviews individual Agent Performance Reports.

---

## 5. Database Changes (Schema Proposal Only — No Migrations)

### Existing Models Requiring Small Additions
- **`Property`** ([schema.prisma](file:///E:/ApexaHoldings/apex/prisma/schema.prisma#L153)): Add verified sales fields so AI never guesses: `developerName String?`, `handoverDate String?`, `paymentPlanJson Json?`, `amenities String[] @default([])`, `availabilityStatus String @default("AVAILABLE")`, `guaranteedYieldAllowed Boolean @default(false)` (audit safeguard).
- **`Lead`** ([schema.prisma](file:///E:/ApexaHoldings/apex/prisma/schema.prisma#L825)): Add `purchaseTimeline String?`, `paymentPlanPreference String?`, `preferredLanguage String?`, `qualificationScore Int?`, `aiHandled Boolean @default(false)`, `conversationOwner String @default("HUMAN")` (`"AI" | "HUMAN" | "PAUSED"`), `handoverAt DateTime?`, `handoverReason String?`, `lastCustomerMessageAt DateTime?`, `optOutChannels String[] @default([])`.
- **`LeadCommunication`** ([schema.prisma](file:///E:/ApexaHoldings/apex/prisma/schema.prisma#L931)): Add `callRecordId String?`, `aiGenerated Boolean @default(false)`, `externalMessageId String?`.
- **`LeadSource` enum**: Add `WHATSAPP`, `AI_WEB_CHAT`, `AI_VOICE`.

### New Prisma Models to Add

| Model | Purpose | Key Columns & Indexes |
|---|---|---|
| `WebhookEventLog` | DB-backed idempotency replacing in-memory `Set` in `whatsapp.ts` | `provider`, `eventId @unique`, `eventType`, `payload Json`, `status`, `processedAt` |
| `CountryCompliancePolicy` | Configurable per-market legal & AI disclosure rules | `countryCode @unique` (`IN`,`AE`,`TH`,`AU`,`MY`,`GE`), `recordingAllowed`, `consentMode` (`ONE_PARTY`/`ALL_PARTY`/`BLOCKED`), `disclosureScript`, `aiDisclosureRequired`, `retentionDays`, `crossBorderTransferNote`, `allowedProviders Json` |
| `ConsentRecord` | Immutable customer/agent consent & withdrawal ledger | `subjectType` (`LEAD`/`AGENT`), `subjectId`, `channel`, `purpose` (`RECORDING`/`AI_CHAT`/`MARKETING`), `status` (`GRANTED`/`DENIED`/`WITHDRAWN`), `countryCode`, `evidence Json`, `capturedAt`, `withdrawnAt` |
| `AiSalesState` | Structured conversation state & handover brief per `Lead` | `leadId @unique`, `sessionId`, `channel`, `stage`, `extractedSlots Json`, `qualificationScore`, `objections Json`, `lastAiReplyAt`, `handoverSummary`, `escalationReason` |
| `AiFollowUpJob` | Durable Postgres queue (clones `PropertyImageEmbedding` lease pattern) | `leadId`, `channel`, `templateKey`, `scheduledFor`, `status`, `attempts`, `maxAttempts`, `lockedBy`, `leaseExpiresAt`, `lastError` |
| `CallRecord` | Master record for every inbound/outbound company call | `callRef @unique`, `provider`, `providerCallSid @unique`, `leadId`, `agentId`, `direction`, `status` (`RINGING`/`ANSWERED`/`MISSED`/`FAILED`), `fromNumber`, `toNumber`, `countryCode`, `durationSec`, `talkTimeSec`, `recordingR2Key`, `recordingDeletedAt`, `consentStatus`, `startedAt`, `endedAt` |
| `CallTranscriptSegment` | Timestamped, speaker-labeled transcript lines | `callRecordId`, `speaker` (`AGENT`/`CUSTOMER`/`UNKNOWN`), `channelIndex`, `startMs`, `endMs`, `text`, `confidence`, `language`; index `(callRecordId, startMs)` |
| `CallAnalysis` | Structured AI QA, extraction, fact-checking & coaching | `callRecordId @unique`, `summary`, `interestLevel`, `sentiment`, `requirementsJson`, `propertiesDiscussed Json`, `objectionsJson`, `commitmentsJson`, `riskFlagsJson` (e.g., unsupported ROI/price), `followUpDueAt`, `coachingNotes`, `compliancePassed`, `model`, `promptTokens`, `completionTokens` |
| `CallProcessingJob` | Durable Postgres async pipeline for R2 copy → STT → AI QA | `callRecordId`, `stage` (`COPY_AUDIO`/`TRANSCRIBE`/`ANALYZE`), `status`, `attempts`, `nextRunAt`, `lockedAt`, `lockedBy`, `leaseExpiresAt`, `lastError` |
| `RecordingAccessLog` | Immutable audit trail whenever a manager listens/downloads | `callRecordId`, `adminId`, `action` (`PLAY`/`DOWNLOAD`/`DELETE`), `ipAddress`, `userAgent`, `createdAt` |

### Data Retention & Deletion Strategy
- Configurable `retentionDays` per `CountryCompliancePolicy` (e.g., 90–365 days for audio, anonymized transcripts/metrics retained longer).
- Automated nightly purge job deletes expired R2 audio (`recordingDeletedAt = NOW()`), keeping non-PII analytics.
- Data-subject deletion requests extend `/api/consent/withdraw` to cascade-delete/anonymize transcripts, recordings, and chat sessions.

---

## 6. API & Backend Requirements

### New API Endpoints
- **Public AI Sales Chat (Feature 1):**
  - `POST /api/public/ai/chat` — Public web concierge with `CLIENT` scope, IP rate limiting, `wrapUserInput`, `assertNoOutputLeaks`, lead capture & property SQL tool.
  - `POST /api/ai/sales/handover` — Internal/admin/agent endpoint to pause AI or take over a thread.
- **Telephony & Call Intelligence (Feature 2):**
  - `POST /api/agent/calls/token` — Issues short-lived WebRTC browser dialer token for **verified** agents only.
  - `POST /api/agent/calls/initiate` — Validates `CountryCompliancePolicy` + `assertLeadAccess` before allowing outbound dial.
  - `POST /api/webhooks/telephony` — Signature-verified webhook (`X-Twilio-Signature` etc.) for call events & recording completion (idempotent via `WebhookEventLog`).
  - `GET /api/admin/calls` — Paginated, filterable call monitoring list (`LEADS:READ` / new `CALLS:READ`).
  - `GET /api/admin/calls/[id]` — Full call metadata, timestamped transcript, AI summary, risk flags.
  - `GET /api/admin/calls/[id]/audio` — Checks `CALLS:PLAY_RECORDING`, logs `RecordingAccessLog`, returns `120s` signed R2 GET URL.
  - `DELETE /api/admin/calls/[id]/audio` — Authorized deletion/DSAR purge (`CALLS:DELETE_RECORDING`).
  - `GET /api/admin/agents/performance` — Aggregated call & conversation intelligence metrics per agent.
  - `GET/PUT /api/admin/compliance/policies` — Manage `CountryCompliancePolicy` per market (`SUPER_ADMIN`).
- **Background Worker Entrypoint:**
  - `scripts/workers/process-ai-jobs.ts` (run via PM2/systemd cron every 15–60s on VPS) claiming lease-locked rows from `CallProcessingJob` and `AiFollowUpJob`, plus daily retention purge.

### Existing Endpoints to Modify
- `/api/webhooks/whatsapp/route.ts` + `src/lib/whatsapp.ts` — Switch dedup to `WebhookEventLog`, correlate with `Lead`, invoke `AiSalesOrchestrator` when `conversationOwner === 'AI'`.
- `/api/enquiries/route.ts` — Trigger optional AI welcome/follow-up enqueue for new leads.
- `/api/agent/leads/[id]/route.ts` — Return `aiSalesState`, `callRecords`, and takeover controls.

---

## 7. Frontend & CRM Changes

### New Screens
1. **Public Website AI Sales Concierge Widget** (`src/components/public/AiSalesConcierge.tsx`) — Floating chat across public pages with property cards, language auto-detect, consent notice, and lead capture.
2. **Admin Conversation Intelligence Dashboard** (`/admin/calls`) — Centralized table of all calls with filters (Agent, Country, Interest Level, Risk Flag, Missed/Answered, Date Range), quick KPI strip, and global transcript search.
3. **Admin Call Detail & Player** (`/admin/calls/[id]`) — Audio waveform player (uses short-lived signed R2 URL), clickable timestamped diarized transcript (click line → jump audio), AI summary card, extracted requirements, **Fact-Check / Unsupported Promise Alert Banner**, and actionable coaching notes.
4. **Admin Agent Performance & Coaching Report** (`/admin/agents/performance`) — Side-by-side metrics table + drill-down charts (Calls Made/Received, Answered/Missed, Avg Duration, Response Time, Follow-Up Completion, Interest Level, Qualified Leads, Appointments, Conversion Rate, Lost Reasons, AI Coaching themes).
5. **Admin Compliance & Country Policies Page** (`/admin/settings/compliance`) — Toggle recording consent mode, disclosure script, retention days, and AI disclosure per country (`IN`, `AE`, `TH`, `AU`, `MY`, `GE`).

### Existing Screens to Enhance
- **Agent Lead Detail (`/agent/leads/[id]`)** — Add **Call Client** browser dialer button, **AI Sales Conversation Panel** with **Take Over / Pause AI** button, AI handover summary card, and call history items (transcripts viewable only for agent's own calls).
- **Admin Lead Detail (`/admin/leads/[id]`)** — Unified timeline merging web chat, WhatsApp, email, and recorded calls.
- **Agent Dashboard (`/agent/dashboard`)** — Compact personal call/follow-up checklist widget.

---

## 8. Third-Party Services & Estimated Costs

> [!NOTE]
> Prices marked **[Verified]** come from official published docs/search results checked during this analysis. Prices marked **[Estimated]** are indicative planning ranges and must be confirmed directly with vendors for exact country-pair routes and volume contracts.

### Provider Comparison

| Category | Recommended Option | Pricing | Notes & Trade-Offs |
|---|---|---|---|
| **Cloud Telephony & Recording** | **Twilio Programmable Voice** *(global baseline)* + regional carrier where restricted | Recording: **$0.0025/min** **[Verified]**; Twilio cloud storage **$0.0005/min/mo** (waived when moved to R2) **[Verified]**. Browser/SIP leg: **$0.0040/min** **[Verified]**. Call to India mobile: **~$0.0496/min** **[Verified]**; UAE mobile: **~$0.2995/min**, local **~$0.3635/min** **[Verified]**. | Best global API & WebRTC SDK. **Watch UAE & India rules** (see Section 11). |
| **India-Focused Alternative** | **Exotel / Plivo** *(for local +91 teams)* | **[Estimated]** ~\$0.008–\$0.02/min + monthly number/rental | Stronger local TRAI/DLT compliance inside India than global VoIP trunks. |
| **Speech-to-Text + Diarization** | **Deepgram Nova-3 Batch** *(Recommended)* | Monolingual: **$0.0043/min** **[Verified]**; Multilingual: **$0.0052–$0.0058/min** **[Verified]**. Batch `diarize=true`: **Included free** **[Verified]**. Optional PII redaction: +**$0.0020/min** **[Verified]**. | **Note:** Dual-channel stereo audio bills per channel (2× minutes). Includes $200 free test credit **[Verified]**. |
| **STT Alternative** | OpenAI `whisper-1` / `gpt-4o-transcribe` | **[Estimated]** ~$0.006/min | Good accuracy, but lacks free native batch diarization vs Deepgram. |
| **LLM (Chat, Extraction, QA)** | **Existing Gemini / OpenAI via `modelFactory.ts`** | **[Estimated]** Gemini Flash-Lite / GPT-4o-mini: ~$0.0005–$0.003 per chat turn or call analysis | Already integrated; use `gemini-embedding-001` (billed tier in prod) for RAG. |
| **WhatsApp Business Platform** | **Existing Meta Cloud API (`whatsapp.ts`)** | **Per-message delivery model** **[Verified]**: Inbound free; **1,000 free service messages/number/mo**; Utility & Auth eligible for volume tiers; Marketing flat rate (no volume discount), varies by country **[Verified]**. | Zero BSP markup when calling Meta Graph API directly (already coded!). |
| **Recording Storage** | **Existing Cloudflare R2** | **10 GB/mo free**, then **$0.0185/GB-month** (Standard, 2027 rate; egress **free**) **[Verified]**. | Mono MP3 32–48 kbps ≈ **15–22 MB/hour** → ~450–650 hours fits inside the 10 GB free tier! |
| **Real-Time AI Voice (Phase 4+)** | LiveKit / Vapi / Retell + Twilio Media Streams | **[Estimated]** $0.05–$0.15/min all-in (LLM + STT + TTS + orchestration) | Defer until Phase 4 after text/WhatsApp + human call QA are proven. |

### Monthly Operating Cost Estimates **[Estimated Planning Scenarios]**

*Assumes mono compressed MP3 moved to R2 immediately, Deepgram Nova-3 multilingual batch, Gemini Flash-Lite / GPT-4o-mini for QA & chat, standard mix of India/SE-Asia/international calling.*

| Usage Tier | Monthly Call Volume | Leads / WhatsApp | Telephony + Rec | Deepgram STT | AI LLM + Embeds | WhatsApp | R2 Storage | **Total Est. / mo** |
|---|---|---|---|---|---|---|---|---|
| **Starter (Pilot)** | 1,000 min (~16 hrs) | 300 leads | $35 – $90 | ~$6 | $5 – $15 | $0 – $15 | **$0** (free tier) | **~$46 – $126** |
| **Growth** | 5,000 min (~83 hrs) | 1,500 leads | $160 – $450 | ~$29 (or ~$58 stereo) | $25 – $60 | $30 – $90 | **$0 – $1** | **~$244 – $630** |
| **Scale** | 20,000 min (~333 hrs) | 5,000 leads | $600 – $1,800 | ~$116 (or ~$232 stereo) | $90 – $220 | $120 – $350 | **$1 – $3** | **~$927 – $2,603** |

*(UAE mobile minutes are significantly higher at ~$0.2995/min **[Verified]**, so heavy UAE calling shifts totals toward the upper bound.)*

---

## 9. Security & Compliance Architecture

### Technical Security Controls
- **Private Storage Only:** Store call audio under `call-recordings/` in a **private R2 bucket** (`R2_AI_PRIVATE_BUCKET` or non-public prefix). Never expose direct R2 URLs. Serve only via `120s` presigned GET URLs after RBAC checks.
- **New RBAC Permissions (`src/lib/rbac.ts`):**
  - `CALLS:READ` (list/view own/team calls & transcripts)
  - `CALLS:PLAY_RECORDING` (audio playback — triggers `RecordingAccessLog`)
  - `CALLS:EXPORT_REPORT` / `CALLS:DELETE_RECORDING` (`SUPER_ADMIN` only)
  - `COMPLIANCE:MANAGE` (edit `CountryCompliancePolicy`)
  - `AI_SALES:MANAGE` (view/intervene/override AI conversations)
- **Webhook Integrity:** Verify HMAC/provider signatures (`X-Twilio-Signature`, `X-Hub-Signature-256`), reject unsigned payloads in production, deduplicate in `WebhookEventLog`.
- **Encryption & PII:** R2 encrypts at rest; HTTPS/TLS in transit; optional Deepgram PII redaction (`+$0.002/min`) for sensitive payment/ID numbers in transcripts.
- **Guardrails:** Reuse `wrapUserInput`, `assertNoOutputLeaks`, and `checkRateLimit` on all public AI chat & WhatsApp routes.

### International Market Compliance Matrix

> [!CAUTION]
> **Legal Permission vs. Technical Feasibility:** Just because a telephony provider *can* record a call does **not** make it lawful in every country. Consult qualified local legal counsel before enabling recording or AI calling in each jurisdiction.

| Market | Key Regulatory Considerations | Recommended Policy Setting |
|---|---|---|
| **India** | **DPDP Act** (consent, withdrawal, purpose limitation — repo already has `consent-dpdp.ts`); **TRAI/DLT** telemarketing rules. Outbound VoIP to India via Twilio requires international Caller ID; no automated Voice OTPs **[Verified]**. | Explicit disclosure + opt-in/consent log; DND check before outbound campaigns; consider licensed local carrier (Exotel/Plivo) for +91 calls. |
| **UAE / Dubai** | **Very strict TDRA VoIP restrictions** and privacy/criminal penalties for unauthorized call recording. Twilio strictly prohibits outbound calls from UAE geographic numbers **[Verified]**. | **Default: `consentMode = ALL_PARTY` or `RECORDING_DISABLED` on VoIP** until local counsel & licensed e& / du enterprise solution confirm approval. |
| **Thailand** | **PDPA** (notice, lawful basis/consent, cross-border transfer rules, retention & deletion rights). | Upfront recording disclosure + explicit consent log + configurable retention. |
| **Australia** | **Privacy Act** + **state-level Surveillance Devices Acts** (varies by state — some require all-party consent for recording private conversations). | Safest default: **All-party notice/consent** before recording starts. |
| **Malaysia** | **PDPA** (notice & choice, security, retention, disclosure rules for personal data). | Clear recording & AI disclosure notice + opt-out support. |
| **Georgia** | Personal data protection & electronic communications consent rules. | Explicit disclosure & consent log before recording. |

### Employee Monitoring Transparency
- Human agents must acknowledge a **written Call Recording & AI Coaching Policy** during onboarding (`/agent/verify-profile` or portal modal) before the browser dialer is enabled.
- Never secretly record personal SIM calls or intercept third-party apps (e.g., personal WhatsApp calls).

---

## 10. Complete Phased Development Roadmap

Each phase is independently testable and delivers business value before starting the next.

### Phase 0 — Foundations & Production Hardening *(Prerequisite)*
- **Objective:** Prepare schema, compliance rules, and reliable webhooks/jobs without changing live UX.
- **Tasks:** Add `WebhookEventLog`, `CountryCompliancePolicy`, `ConsentRecord`, `CallProcessingJob`, `AiFollowUpJob`; add structured sales fields to `Property` (`developerName`, `handoverDate`, `paymentPlanJson`, `amenities`, `availabilityStatus`); move `whatsapp.ts` dedup from in-memory `Set` to `WebhookEventLog`; upgrade prod `ADMIN_AGENT_BOT` key to billed tier; re-upload updated `agent-portal-kb.md`.
- **Dependencies:** Legal review of initial `CountryCompliancePolicy` defaults per market.
- **Acceptance Criteria:** Zero duplicate webhook processing across server restarts; `Property` holds verified sales fields; new RBAC permissions seeded.

### Phase 1 — Public Website AI Sales Agent & Human Handover
- **Objective:** Launch zero-hallucination AI concierge on the public website that qualifies leads, recommends live properties with FX conversion, and hands over to human agents.
- **Files likely created:** `src/lib/ai/salesOrchestrator.ts`, `src/lib/ai/propertyMatcher.ts`, `src/app/api/public/ai/chat/route.ts`, `src/app/api/ai/sales/handover/route.ts`, `src/components/public/AiSalesConcierge.tsx`.
- **Files likely modified:** `src/lib/ai/tools.ts`, `src/lib/ai/ragEngine.ts`, `src/app/layout.tsx`, `src/app/(agent)/agent/leads/[id]/page.tsx`.
- **Security & Testing:** IP + session rate limits, `wrapUserInput`, `assertNoOutputLeaks`, prompt-injection tests, hallucination test suite ensuring AI never invents prices/ROI/availability.
- **Acceptance Criteria:** AI recommends only published, unsold DB properties with accurate converted currency; hot lead triggers `AgentNotification` + pauses AI (`conversationOwner = 'HUMAN'`).

### Phase 2 — WhatsApp Business & Automated Follow-Up Worker
- **Objective:** Activate the existing `whatsapp.ts` scaffold for two-way AI sales conversations and automated follow-ups.
- **Files likely created:** `scripts/workers/process-ai-jobs.ts`, `src/lib/ai/followUpTemplates.ts`.
- **Files likely modified:** `src/lib/whatsapp.ts`, `src/app/api/webhooks/whatsapp/route.ts`, `src/app/api/enquiries/route.ts`.
- **External Integrations:** Meta WhatsApp Business Platform (`WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, approved utility/marketing templates).
- **Acceptance Criteria:** Inbound WhatsApp creates/updates `Lead` and receives grounded AI reply within 5s; 24h/72h follow-ups obey opt-out & template rules; webhook replays are safely ignored.

### Phase 3 — Company Cloud Telephony, Recording & R2 Pipeline
- **Objective:** Enable verified agents to make/receive recorded company calls inside `/agent/leads/[id]` with compliance gating and private R2 storage.
- **Files likely created:** `src/lib/telephony/provider.ts`, `src/app/api/agent/calls/token/route.ts`, `src/app/api/agent/calls/initiate/route.ts`, `src/app/api/webhooks/telephony/route.ts`, `src/app/api/admin/calls/[id]/audio/route.ts`, `src/components/agent/CallDialer.tsx`.
- **External Integrations:** Twilio Voice SDK (and optional regional Indian carrier adapter) + private R2 `call-recordings/` prefix.
- **Acceptance Criteria:** Outbound call blocked if country policy forbids recording or consent notice isn't acknowledged; completed recording lands in private R2; manager playback requires `CALLS:PLAY_RECORDING` and writes `RecordingAccessLog`.

### Phase 4 — Transcription, AI Conversation QA & Management Dashboard
- **Objective:** Automatically transcribe recordings, fact-check agent promises against the Property DB, detect objections/missed follow-ups, and deliver coaching analytics.
- **Files likely created:** `src/lib/ai/transcription.ts`, `src/lib/ai/callAnalyzer.ts`, `src/app/(admin)/admin/calls/page.tsx`, `src/app/(admin)/admin/calls/[id]/page.tsx`, `src/app/(admin)/admin/agents/performance/page.tsx`.
- **External Integrations:** Deepgram Nova-3 Batch API (`diarize=true`).
- **Acceptance Criteria:** Post-call job completes within 2–5 minutes of call end; timestamped speaker-labeled transcript renders with synced audio; unsupported ROI/price promises trigger risk flags; dashboard reports all 13 requested agent metrics.

### Phase 5 — Real-Time AI Voice Sales Agent *(Optional Future Phase)*
- **Objective:** Automated inbound/outbound AI phone calls for high-volume lead qualification once Phases 1–4 are proven.
- **Architecture:** Twilio Media Streams + real-time voice orchestrator (e.g., LiveKit/Vapi/Retell) calling the existing `salesOrchestrator.ts` + `propertyMatcher.ts` APIs.
- **Acceptance Criteria:** Sub-1.5s conversational turn latency, clear AI voice disclosure at call start, instant warm transfer to human agent on request.

---

## 11. Risks & Technical Limitations

| Risk Area | Detail & Mitigation |
|---|---|
| **Personal SIM Calling** | A web CRM **cannot** record or monitor calls made from an agent's personal SIM or phone app. *Mitigation:* Mandate company cloud telephony (`CallDialer`) for tracked leads; log manual call summaries separately as unverified. |
| **WhatsApp Call Recording** | Meta's WhatsApp Business API does **not** allow silent third-party recording of WhatsApp voice/video calls. *Mitigation:* Use WhatsApp for text/media AI sales and route voice calls through company cloud telephony. |
| **International VoIP Restrictions** | UAE (TDRA) prohibits outbound VoIP from UAE geographic numbers; India limits local Caller ID & bans voice OTPs **[Verified]**. *Mitigation:* Country-specific `CountryCompliancePolicy` + regional carrier adapter. |
| **AI Hallucinations** | Inventing handover dates, payment plans, or guaranteed yields creates severe legal/reputational risk. *Mitigation:* Never store guessed specs; deterministic SQL property lookup + strict system prompt + post-generation fact-checker. |
| **Voice Latency** | Real-time AI voice feels unnatural above ~1.2–1.5s response delay. *Mitigation:* Defer real-time voice AI to Phase 5; prioritize instant text/WhatsApp AI first. |
| **Recording & STT Failures** | Network drops or noisy audio degrade diarization/accuracy. *Mitigation:* Dual-channel recording where supported, durable retry queue (`CallProcessingJob`), and graceful `FAILED` UI state with manual retry. |
| **Data Protection & Vendor Lock-In** | Storing recordings with telephony vendors risks fees and lock-in. *Mitigation:* Provider-agnostic `telephony/provider.ts` interface + immediate transfer to private Cloudflare R2. |

---

## 12. Final Recommendations

1. **Reuse what you already built** — do **not** rebuild the CRM, RBAC, pgvector RAG, R2 presigned pipeline, WhatsApp webhook scaffold, or Postgres job queue pattern.
2. **Build in the highest-ROI order:**
   - **First (Phase 0 → 1):** Schema hardening + **Public Website AI Sales Agent** (fastest ROI, zero telephony legal risk, reuses 80% of existing AI code).
   - **Second (Phase 2):** **WhatsApp Business AI + Automated Follow-Ups** (activates existing `whatsapp.ts`).
   - **Third (Phase 3 → 4):** **Company Cloud Telephony + Private R2 Recording + Deepgram Transcription + AI QA/Coaching Dashboard** (roll out country-by-country starting with lowest-restriction markets after legal sign-off).
   - **Last (Phase 5):** **Real-Time AI Voice Agent** (only after text sales playbooks, property metadata, and telephony compliance are battle-tested).
3. **Key decision needed from you before starting Phase 0:**
   - Confirm your **first pilot country** for call recording (e.g., India via Exotel/Plivo vs international via Twilio).
   - Confirm **whether `Property` payment plans/handover dates/developer names** will be entered manually in Admin CMS or imported from sheets.
   - Confirm **recording policy default** (recommend all-party disclosure notice globally for legal safety).
