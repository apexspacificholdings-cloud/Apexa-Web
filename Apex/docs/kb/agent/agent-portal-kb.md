---
audience: agent
portal: Apex Pacific Agent Portal
version: 2.0
scope: End-to-End Agent CRM, Listings, KYC, Commissions, Support & AI Assistant Guide
---

# Apex Pacific Holdings — Agent Portal Complete End-to-End Knowledge Base

---

## Chapter 1: System Overview, Architecture & AI Chatbot Routing Rules

### 1.1 Purpose of This Knowledge Base
This document is the authoritative, end-to-end operational manual for **Apex Pacific Holdings Agents** using the **Apex Agent Portal**. It covers every screen, route, form field, status transition, document requirement, commission rule, and CRM workflow available to agents.

### 1.2 How the Agent AI Assistant Uses This Document
The Agent AI Assistant operates on a **hybrid architecture**:

1. **Static Knowledge Base (This Document):**
   - Answers all **how-to**, **navigation**, **workflow**, **status meaning**, **document requirement**, and **policy** questions.
   - Provides **exact, verified portal routes** so the assistant never invents or guesses URLs.
2. **Live CRM Database Tools (`crmRag` + `assertLeadAccess`):**
   - Answers all **dynamic, client-specific** questions (for example: *"What was the last conversation with lead Ravi?"*, *"Show me Ravi's budget"*, or *"Take me to Ravi's chat"*).
   - Queries PostgreSQL **scoped strictly to the logged-in agent** (`assertLeadAccess(user, leadId)`).
   - Returns exact, real-time data along with a deterministic deep-link URL (`/agent/leads/{leadId}`).
   - If multiple assigned leads share a name (e.g., two leads named *Ravi*), the assistant lists all matching leads with their `leadRef` (e.g., `LEAD-A1B2C3D4`) and direct links to each `/agent/leads/{leadId}` page rather than guessing.

> **Critical Routing Distinction:**
> - **All Projects, Full Property Details & Pricing** live inside `/agent/projects` (by country at `/agent/projects/{countrySlug}` and individual project pages at `/agent/projects/{countrySlug}/{slug}`).
> - **Buyer Lead Conversations & Enquiries** live inside `/agent/leads/{leadId}`.
> - **Agent-to-Admin Advisory Support Tickets** live inside `/agent/messages`.
> - Never direct an agent to `/agent/messages` when they are asking about a buyer lead's chat or communication history, or when they are asking to view project details, availability, or pricing that can be browsed in `/agent/projects`.

### 1.3 Master Route Map (All Agent Portal Pages)

| Module / Page | Exact URL Route | Access & Preconditions | Primary Purpose |
| :--- | :--- | :--- | :--- |
| **Agent Login** | `/agent/login` | Public (unauthenticated) | Sign in with email and password |
| **Forgot Password** | `/agent/forgot-password` | Public | Request a password reset link |
| **Reset Password** | `/agent/reset-password` | Public (with reset token) | Set a new account password |
| **Profile / KYC Verification** | `/agent/verify-profile` | Authenticated Agent (`!VERIFIED`) | Upload KYC docs & submit for admin verification |
| **Dashboard** | `/agent/dashboard` | Authenticated Agent | KPIs, mandate pipeline, lead metrics, commission summary |
| **My Profile** | `/agent/profile` | Authenticated Agent | Edit personal/agency info, headshot, and password |
| **Assigned Leads** | `/agent/leads` | Authenticated Agent | Search and filter buyer leads assigned to you |
| **Lead Detail & CRM** | `/agent/leads/{leadId}` | Authenticated Agent (assigned lead) | Full CRM workspace: comms, follow-ups, matching, deals |
| **All Projects** | `/agent/projects` | **Verified Agent Only (`VERIFIED`)** | Browse all published Apex Pacific projects by country, with full details and pricing |
| **Projects by Country** | `/agent/projects/{countrySlug}` | **Verified Agent Only (`VERIFIED`)** | View all published projects in a specific country (e.g., Dubai, Australia, Thailand, Malaysia, Georgia) |
| **Project Detail & Pricing** | `/agent/projects/{countrySlug}/{slug}` | **Verified Agent Only (`VERIFIED`)** | Full project specs, location, highlights, availability, and asking price |
| **My Listings** | `/agent/properties` | Authenticated Agent | View submitted mandates, feedback, and live status |
| **Submit Property** | `/agent/properties/new` | **Verified Agent Only (`VERIFIED`)** | 4-step wizard to submit a new luxury property mandate |
| **Edit / Manage Listing** | `/agent/properties/{propertyId}` | Authenticated Agent (own listing) | Update listing & confidential mandate documents |
| **My Commissions** | `/agent/commissions` | Authenticated Agent | Earnings ledger, currency breakdown, period filters |
| **Documents Vault** | `/agent/documents` | Authenticated Agent | Manage KYC docs & upload supplementary documents |
| **Notifications** | `/agent/notifications` | Authenticated Agent | View alerts for feedback, assignments, and deals |
| **Support & Messages** | `/agent/messages` | Authenticated Agent | Submit & track executive advisory tickets with Admin |

---

## Chapter 2: Authentication, Onboarding & Session Lifecycle

### 2.1 Signing In (`/agent/login`)
1. Navigate to `/agent/login`.
2. Enter your registered **Email** and **Password**.
3. Upon successful authentication via `/api/agent/auth/login`, a secure session cookie is issued and you are redirected to `/agent/dashboard` (or `/agent/verify-profile` if verification is pending).

### 2.2 Password Recovery (`/agent/forgot-password` & `/agent/reset-password`)
- **Forgot Password (`/agent/forgot-password`):** Enter your registered agent email to trigger a password reset email via `/api/agent/auth/forgot-password`.
- **Reset Password (`/agent/reset-password`):** Open the reset link from your email, enter and confirm your new password, and submit via `/api/agent/auth/reset-password`.

### 2.3 Signing Out
- Click the **Logout / Sign Out** button in the top navigation bar ([AgentNavbar.tsx](file:///c:/Users/91963/OneDrive/Desktop/Apex_Holdings/Apexa-Web/Apex/src/components/agent/AgentNavbar.tsx)) or sidebar ([AgentLayoutShell.tsx](file:///c:/Users/91963/OneDrive/Desktop/Apex_Holdings/Apexa-Web/Apex/src/components/agent/AgentLayoutShell.tsx)).
- This calls `POST /api/agent/auth/logout`, clears your session, and redirects you to `/agent/login`.

---

## Chapter 3: Profile Verification & KYC Onboarding (`/agent/verify-profile`)

### 3.1 Why Verification Matters
New or unverified agent accounts have `verificationStatus` set to a non-verified state (e.g., `PENDING` or `UNVERIFIED`). Until an Admin reviews and approves your KYC submission (`verificationStatus === 'VERIFIED'`):
- **Dashboard & CRM Access:** You can access `/agent/dashboard`, `/agent/profile`, `/agent/leads`, `/agent/documents`, `/agent/commissions`, `/agent/notifications`, and `/agent/messages`.
- **Locked Feature:** **Submit Property (`/agent/properties/new`) is locked** in both the top navbar and the left sidebar (`Submit Property (Locked)`). Clicking the verification badge redirects you to `/agent/verify-profile`.

### 3.2 Required Information & Documents on `/agent/verify-profile`
To submit your account for verification, provide the following:

| Field | Requirement | Notes |
| :--- | :--- | :--- |
| **Government ID (`govtIdUrl`)** | Required | Passport, National ID, or Emirates ID (image or PDF uploaded to Cloudflare R2 via `/api/agent/kyc/upload`). |
| **Real Estate License (`licenseUrl`)** | Required | Valid brokerage/agent license or RERA/regulatory certificate (image or PDF). |
| **Profile Headshot (`photoUrl`)** | Required / Recommended | Professional portrait photo used on your agent profile. |
| **Location City (`locationCity`)** | Required | Primary operating city (e.g., Dubai, Bangkok, Kuala Lumpur, Melbourne). |
| **Agency Name (`agencyName`)** | Optional / Recommended | Brokerage or agency affiliation name. |

### 3.3 Step-by-Step Verification Workflow
1. Open `/agent/verify-profile` (or click the **Verification Required** badge in the header).
2. Upload your **Government ID**, **Real Estate License**, and **Profile Photo**. Each file uploads directly to Cloudflare R2 and displays its filename and file size.
3. Fill in **Location City** and **Agency Name**.
4. Click **Submit for Verification** (`POST /api/agent/kyc/submit`).
5. Wait for Admin review. Once approved (`VERIFIED`), `/agent/verify-profile` automatically redirects you to `/agent/dashboard`, and `/agent/properties/new` unlocks immediately.

---

## Chapter 4: Agent Dashboard & KPIs (`/agent/dashboard`)

### 4.1 Purpose
`/agent/dashboard` is your command center showing mandate submission health, buyer lead activity, and commission earnings at a glance.

### 4.2 Dashboard Sections & Metrics
1. **Verification Banner (if unverified):**
   - Displays a prominent prompt linking to `/agent/verify-profile` if `verificationStatus !== 'VERIFIED'`.
2. **Property Mandate KPIs:**
   - **Total Properties:** All mandates you have created/submitted.
   - **Pending Review (`PENDING_REVIEW`):** Listings currently awaiting admin approval.
   - **Changes Requested (`CHANGES_REQUESTED`):** Listings where Admin left feedback requiring your update.
   - **Approved / Published Live (`APPROVED`):** Active mandates live on the platform.
   - **Deals Closed:** Total closed property deals.
3. **Commission Pipeline & Earnings:**
   - **Estimated Commission Pipeline:** Multi-currency summary of expected commissions across active/pending deals (`pipelineByCurrency`).
   - **Received Commission Total:** Multi-currency summary of paid/settled commissions (`receivedByCurrency`).
4. **Assigned Lead Metrics (`leadMetrics`):**
   - Total assigned leads, leads requiring follow-up, and active pipeline counts with quick links to `/agent/leads`.
5. **Recent Properties Table / Cards:**
   - Lists your most recently updated mandates with status badges:
     - `Published Live` (`APPROVED` — green)
     - `Under Review` (`PENDING_REVIEW` — amber)
     - `Action Required` (`CHANGES_REQUESTED` — rose/pulsing)
   - Displays `adminFeedbackNotes` when changes are requested and provides quick links to `/agent/properties/{propertyId}`.

---

## Chapter 5: Assigned Leads Directory (`/agent/leads`)

### 5.1 Purpose
`/agent/leads` displays every buyer/investor lead assigned to you by Admin. You only see leads assigned to your agent account.

### 5.2 Filtering & Searching
- **Text Search:** Search instantaneously by **Client Name**, **Email**, **Phone**, or **Lead Ref** (e.g., `LEAD-A1B2C3D4`).
- **Status Filter:** Filter by `ALL` or any specific `LeadStatus` (also supports URL query parameter `/agent/leads?status=IN_PROGRESS`).
- **In-Progress Focus:** Statuses in `LEAD_IN_PROGRESS_STATUSES` (`CONTACT_ATTEMPTED`, `CONTACTED`, `IN_PROGRESS`, `PROPERTY_SHORTLISTED`, `VIEWING_DISCUSSION`, `NRR`) highlight active deals needing attention.

### 5.3 Information Shown Per Lead
Each lead entry displays:
- **Client Name & Lead Ref** (`leadRef`)
- **Current Pipeline Status Badge** (color-coded)
- **Preferred Country, Category & Budget Range** (e.g., `AED 2,000,000 – 4,500,000`)
- **Interested Properties** (`propertyInterests`)
- **Last Communication Snippet:** Channel, summary, and timestamp of the most recent logged interaction
- **Next Follow-Up:** Title, channel, and due date (`dueAt`) of the next scheduled follow-up
- **Action Link:** Click any lead to open its full CRM workspace at `/agent/leads/{leadId}`.

---

## Chapter 6: Lead Detail & CRM Workspace (`/agent/leads/{leadId}`)

This is the most comprehensive workspace in the Agent Portal. Every interaction with a buyer lead happens here.

### 6.1 Lead Header & Contact Overview
- Displays `name`, `leadRef`, `status`, `source` (e.g., `PROPERTY_INTEREST`, `WEBSITE_CONTACT`, `PHONE_INQUIRY`, `DIRECT_EMAIL`, `REFERRAL`, `MANUAL`), `assignedAgentAt`, and `firstContactedAt`.
- Displays contact details: `email`, `phone`, `country`.
- If a lead has been soft-deleted (`isDeleted`), displays a read-only banner with `deletedReason`.

### 6.2 Buying Requirements Editor
Agents can view and update the buyer's structured requirements directly on `/agent/leads/{leadId}`:
- **Preferred Country** (`preferredCountry`)
- **Preferred Category** (`preferredCategory`, e.g., Villa, Penthouse, Apartment)
- **Budget Min & Max** (`budgetMin`, `budgetMax`) and **Budget Currency** (`budgetCurrency`, e.g., `USD`, `AED`, `THB`, `MYR`, `AUD`, `GEL`)
- **Preferred Bedrooms** (`preferredBedrooms`)
- **Purchase Purpose** (`purchasePurpose`, e.g., Investment, Primary Residence, Holiday Home)
- **Preferred Channel** (`preferredChannel`)
- **Requirements Summary** (`requirementsSummary`)

Keeping these fields accurate directly improves **AI Property Matching** and **Multi-Currency Budget Explorer** results.

### 6.3 Enquiries & Original Client Messages
- Shows all enquiries linked to this lead (`enquiries`), including:
  - `enquiryRef`
  - `subject` and `message`
  - Linked `property` (if the enquiry came from a specific listing)
  - `submittedAt` timestamp
  - Thread of `replies` (`channel`, `direction`, `body`, `sentAt`)

### 6.4 Communication History, Logging & Email Templates
Agents log every call, WhatsApp chat, email, or meeting in the **Communications** panel:

1. **Supported Channels:** `CALL`, `WHATSAPP`, `EMAIL`, `MEETING`, `OTHER`
2. **Direction:** `OUTBOUND` (agent to client) or `INBOUND` (client to agent)
3. **Fields:**
   - **Summary:** Detailed notes of what was discussed
   - **Outcome:** Result of the interaction (e.g., "Interested in viewing next Tuesday")
   - **Send Actual Email (`commSendEmail`):** When channel is `EMAIL`, you can send a real email directly to the client via SMTP with a custom `Subject` and `Body`, and it is automatically logged in Communication History.
   - **Internal Note (`commInternal`):** Marks a note as internal.
4. **Built-In Email Templates:**
   - **`intro` — Initial Introduction & Discovery Call:** Introduces you as their dedicated property advisor and proposes a discovery call.
   - **`followup` — Scheduled Follow-Up & Next Steps:** Follows up on a specific property (`{{propertyName}}`) with proposed connect time.
   - **`recommendation` — Tailored Property Recommendation:** Presents a shortlisted property with key highlights and dossier offer.
   - **`viewing` — Viewing / Discussion Confirmation:** Confirms date, time, and agenda for a viewing or pricing walkthrough.
   - Placeholders `{{leadName}}`, `{{agentName}}`, and `{{propertyName}}` are populated automatically.

### 6.5 Follow-Ups & Reminders
- **Create Follow-Up:**
  - **Title** (e.g., *"Call Ravi about Palm Jumeirah Villa"*)
  - **Channel** (`CALL`, `WHATSAPP`, `EMAIL`, `MEETING`)
  - **Due Date & Time** (`dueAt`)
  - **Reminder Enabled** (`reminderEnabled` toggle)
  - **Notes**
- **Complete or Cancel Follow-Up:**
  - Mark any `PENDING` follow-up as `COMPLETED` (with a required/optional **Outcome** note) or `CANCELLED`.

### 6.6 Property Recommendations & Multi-Currency Budget Explorer
Agents can search the live Apex inventory and recommend properties directly to the lead:
- **Inventory Search:** Search by property name, city, or country.
- **Multi-Currency Budget Conversion:** Enter a budget and currency (e.g., `USD 1,500,000`) plus a **Tolerance %** (default `20%`). The system converts property asking prices into the lead's budget currency (`convertedPriceInBudgetCurrency`) so cross-border comparisons (AED, THB, MYR, AUD, GEL, USD) are effortless.
- **AI Property Matching (`/api/ai/match-properties`):** Click AI Match to rank active inventory properties against the lead's requirements and budget, with AI-generated match reasoning.
- **Recommend Property (`/api/agent/leads/{leadId}/recommend-property`):** Adds the property to the lead's `propertyInterests` list and tracks its per-property `pipelineStatus`.

### 6.7 Lead Status Lifecycle & Rules
Agents can update a lead's status to any of the **13 Agent-Allowed Statuses**:

| Status Code | Display Label | Meaning & When to Use | Outcome Reason Required? |
| :--- | :--- | :--- | :--- |
| `NEW` | New | Newly assigned lead, not yet contacted | No |
| `CONTACT_ATTEMPTED` | Contact Attempted | Called/messaged, awaiting first reply | No |
| `CONTACTED` | Contacted | Initial two-way contact established | No |
| `IN_PROGRESS` | In Progress | Active ongoing qualification/discussion | No |
| `QUALIFIED` | Qualified | Budget, timeline, and intent verified | No |
| `PROPERTY_SHORTLISTED` | Property Shortlisted | Client has shortlisted 1+ properties | No |
| `VIEWING_DISCUSSION` | Viewing / Discussion | Viewing or detailed walkthrough scheduled/done | No |
| `NEGOTIATION` | Negotiation | Price/terms negotiation underway | No |
| `DEAL_SUBMITTED` | Deal Submitted | Deal submitted to Admin for closing | No |
| `NRR` | NRR (No Response) | Client stopped responding after initial contact | No |
| `UNREACHABLE` | Unreachable | Invalid/unreachable contact details | No |
| `NOT_INTERESTED` | Not Interested | Client declined / no longer looking | **Yes** |
| `LOST` | Lost | Deal lost to competitor or cancelled | **Yes** |

> **Admin-Only Statuses:** `CONVERTED` (final closed deal) and `UNASSIGNED` can **only** be set by an Admin, never by an agent.
> **Outcome Reason Modal:** Selecting `LOST` or `NOT_INTERESTED` opens a modal requiring an `outcomeReason` and `outcomeNotes` before saving.

### 6.8 Submitting a Deal (`/api/agent/leads/{leadId}/submit-deal`)
When a buyer agrees to purchase a property:
1. Open the **Submit Deal** section/modal on `/agent/leads/{leadId}`.
2. Select the **Property** from the lead's interested properties (properties that already have a completed deal `hasCompletedDeal` are marked/guarded).
3. Enter the **Actual Sale Price** (`actualSalePrice`) and **Sale Currency** (`saleCurrency`).
4. Submit the deal. This creates a `Deal` record with a unique `dealRef` and notifies Admin for final verification, commission calculation, and conversion to `CONVERTED`.

### 6.9 Apex AI CRM Assistant (`ApexAiCrmChatbox`)
Available directly inside `/agent/leads/{leadId}`:
- Uses `buildLeadCrmContext` ([crmRag.ts](file:///c:/Users/91963/OneDrive/Desktop/Apex_Holdings/Apexa-Web/Apex/src/lib/ai/crmRag.ts)) to read **only** safe, agent-authorized lead fields (requirements, enquiries, interested properties, non-internal communications, follow-ups).
- **Capabilities:**
  - Summarize the lead's history and next best action.
  - Draft personalized WhatsApp or Email follow-ups (`/api/ai/crm-draft`).
  - Suggest talking points based on the client's preferred country, bedrooms, and budget.
- **Privacy Guardrails:** Never accesses or reveals Admin `Lead.notes`, `EnquiryNote`, `Property.ownerExpectedPrice`, commission rates, or `isInternalNote = true` communications.

---

## Chapter 7: My Listings (`/agent/properties`)

### 7.1 Purpose
`/agent/properties` lists all property mandates you have submitted, along with their review status, admin feedback, and enquiry counts.

### 7.2 Views & Filtering
- **Grid View / List View:** Toggle between visual cards and a compact table.
- **Search & Status Filter:** Filter by property name/city or by `submissionStatus`.

### 7.3 Submission Statuses Explained

| Status | Meaning | Agent Action Available |
| :--- | :--- | :--- |
| `DRAFT` | Saved locally/incomplete, not submitted for review | Continue editing and submit |
| `PENDING_REVIEW` | Submitted and in Admin's review queue | Wait for Admin review |
| `CHANGES_REQUESTED` | Admin reviewed and requested corrections (`adminFeedbackNotes`) | Open `/agent/properties/{propertyId}`, read feedback, update, and resubmit |
| `EDIT_REQUESTED` | You requested an edit on an already-approved listing | Wait for Admin to approve the edit request |
| `APPROVED` | Approved by Admin (live on public site if `isPublished === true`) | Request an edit via `/api/agent/properties/{id}/request-edit` |
| `REJECTED` | Declined by Admin (see `adminFeedbackNotes`) | Review notes or contact Admin via `/agent/messages` |

### 7.4 All Projects Directory (`/agent/projects`)
- **Purpose:** Verified agents can browse the complete live Apex Pacific portfolio directly inside the Agent Portal — **without** contacting Admin via Support & Messages.
- **Routes:**
  - `/agent/projects` — All published countries with live project counts and total portfolio count.
  - `/agent/projects/{countrySlug}` — All published projects in that country market (e.g. `/agent/projects/dubai`, `/agent/projects/australia`, `/agent/projects/thailand`, `/agent/projects/malaysia`, `/agent/projects/georgia`).
  - `/agent/projects/{countrySlug}/{slug}` — Full details for an individual project, including specs, location, highlights, availability status, and asking price.
- **Routing Rule for AI Assistant:** Whenever an agent asks for all project details, full list of projects, or pricing for projects not included in the retrieved context, direct them to **`[All Projects](/agent/projects)`** — do **not** direct them to `/agent/messages` just to view project details or pricing.

---

## Chapter 8: Submit Property Wizard (`/agent/properties/new`)

> **Precondition:** Your account **must** have `verificationStatus === 'VERIFIED'`. If locked, complete `/agent/verify-profile` first.

The wizard guides you through **4 structured steps** before submitting the mandate to Admin:

### Step 1: Specs & Location
- **Property Name (`name`)** — Official residence/project title
- **Card Label (`cardLabel`)** — Default: `Private Mandate`
- **Tagline (`tagline`)** — Short luxury headline
- **Property Type (`type`)** — e.g., `Villa`, `Penthouse`, `Apartment`, `Townhouse`, `Estate`
- **City (`cityName`) & Location Line (`locationLine`)** — e.g., *Palm Jumeirah, Dubai*
- **Specifications:** Bedrooms (`bedroomsCount`), Bathrooms (`bathroomsCount`), Area (`areaNumeric`), Area Unit (`areaUnit`, default `sqft`)
- **Map URL (`mapUrl`)** — Google Maps or location pin link
- **Description (`description`):** Detailed editorial description.
  - **AI Copy Generator (`/api/ai/generate-copy`):** Automatically generates a luxury `type`, `tagline`, and `description` from your specs/photos, with an **Undo** option (`aiCopyUndo`) if you want to revert.

### Step 2: Media (Videos & Photos)
All media files are uploaded directly to **Cloudflare R2** via `/api/agent/properties/upload`:
- **Horizontal Video (Desktop 16:9 — `mainVideoUrl`):** Upload a landscape video file or paste a video URL.
- **Vertical Video (Mobile 9:16 — `mainVideoMobileUrl`):** Upload a portrait/reel video file or paste a URL.
- **Property Photos (`photos`):** Upload multiple high-resolution images or add image URLs.
  - Mark one photo as the **Cover Image** (`isCover`).
  - **AI Image Analysis (`/api/ai/analyze-image`):** Analyze any uploaded photo to auto-extract architectural highlights and visual descriptions.

### Step 3: Legal & Due Diligence (Mandate Type & Confidential Documents)
1. **Select Mandate Type (`mandateType`):**
   - `EXCLUSIVE` — Exclusive mandate with Apex Pacific Holdings
   - `OPEN` — Open/non-exclusive mandate
   - `OFF_MARKET_PRIVATE` — Off-market private placement
2. **Upload Confidential Due Diligence Documents:**
   - **01: Property Ownership Document (`PROPERTY_OWNERSHIP_PROOF`) — Mandatory:** Title deed, land registry deed, or purchase agreement.
   - **02: Property Owner ID (`PROPERTY_OWNER_ID`) — Mandatory:** Owner's national ID, Emirates ID, or passport copy.
   - **03: Marketing Authorisation Agreement (`MARKETING_AUTHORISATION`) — Mandatory:** Signed authorization allowing Apex Pacific Holdings to market the residence.
   - **04: Representative Authorisation / Power of Attorney (`REPRESENTATIVE_AUTHORISATION`) — Conditional / Optional:** Required only if an authorized representative or corporate entity is signing on the owner's behalf.

### Step 4: Financials & Commission Calculator
- **Asking Currency (`askingCurrency`):** Default `AED` (supports platform currencies such as `USD`, `AED`, `THB`, `MYR`, `AUD`, `GEL`).
- **Owner Expected Net Price (`ownerExpectedPrice`):** The net price expected by the property owner.
- **Platform Fee (`apexCommissionPct`):** Fixed at **`2.00%`**.
- **Live Financial Preview (`calculateListingFinancials`):** Automatically calculates the public asking price and fee breakdown. *(Note: Agent commission rate per sqft is assigned by Admin during review.)*
- **Submit:** Click **Submit Mandate** (`POST /api/agent/properties/create`). The listing enters `PENDING_REVIEW` and Admin is notified.

---

## Chapter 9: Editing Listings & Updating Documents (`/agent/properties/{propertyId}`)

### 9.1 Purpose
`/agent/properties/{propertyId}` allows you to review `adminFeedbackNotes`, upload or replace the 4 confidential mandate document categories (`PROPERTY_OWNERSHIP_PROOF`, `PROPERTY_OWNER_ID`, `MARKETING_AUTHORISATION`, `REPRESENTATIVE_AUTHORISATION`), and resubmit listings marked `CHANGES_REQUESTED`.

### 9.2 Requesting Edits on Approved Listings
- Once a listing is `APPROVED`, direct edits are locked to protect live public data.
- To modify an approved listing, use the **Request Edit** action on `/agent/properties` (`POST /api/agent/properties/{id}/request-edit`) with `agentEditNotes` explaining what needs to change. Status updates to `EDIT_REQUESTED` for Admin approval.

---

## Chapter 10: My Commissions & Multi-Currency Ledger (`/agent/commissions`)

### 10.1 Purpose
`/agent/commissions` provides complete transparency into your earned, pending, and paid commissions across all closed or submitted deals.

### 10.2 Features
- **Time Period Filter Tabs:**
  - `1m` — **1 Month**
  - `3m` — **3 Months**
  - `6m` — **6 Months**
  - `1y` — **1 Year**
  - `all` — **All Time**
- **Multi-Currency Breakdown:** Displays separate totals per currency (`CurrencyBreakdownItem`) so AED, USD, THB, MYR, AUD, and GEL earnings are never mixed inaccurately.
- **Commission Ledger Table:** Lists each deal (`dealRef`, property name, client/lead, sale price, assigned sqft, commission rate, estimated/paid commission, `commissionStatus`, and dates).
- **Commission Protocol Info:** Click the protocol info icon for details on how Apex Pacific calculates per-sqft/percentage commissions and payout milestones.

---

## Chapter 11: Documents Vault (`/agent/documents`)

### 11.1 Purpose
`/agent/documents` is your central vault for identity/licensing compliance and supplementary brokerage documents.

### 11.2 What You Can Do Here
1. **View & Replace Core KYC Documents:**
   - **Government ID** (`govtIdUrl`)
   - **Real Estate License** (`licenseUrl`)
   - Click **Replace** to upload a renewed ID or license directly to Cloudflare R2.
2. **Manage Supplementary Documents:**
   - Click **Add Document** to upload additional files (e.g., *Commercial Licensing*, *Agency Certificates*, *Tax/VAT Registration*) with a custom **Title**, **Category**, and file upload.

---

## Chapter 12: Support & Advisory Messages (`/agent/messages`)

### 12.1 Purpose
`/agent/messages` is the **Agent-to-Admin Executive Advisory Desk**. Use this page when you need help from Apex Pacific Admins—**not** for messaging buyer leads.

### 12.2 Submitting & Tracking Advisory Tickets
1. Fill out the **New Advisory Ticket** form:
   - **Category** (default: `Mandate Listing Review`, plus commission, KYC, technical/account topics)
   - **Subject**
   - **Message**
2. Submit (`POST /api/agent/support`). You receive a unique `enquiryRef` (ticket reference).
3. Expand any ticket in your list to read replies (`replies`) from Admin/Executive Advisors and track ticket `status`.

---

## Chapter 13: Notifications (`/agent/notifications`)

### 13.1 Purpose
`/agent/notifications` keeps you updated on lead assignments, listing review decisions (`APPROVED`, `CHANGES_REQUESTED`), deal approvals, and support replies.

### 13.2 Features
- **Filter Tabs:** Switch between **All** and **Unread**.
- **Click-to-Navigate:** Notifications with a `linkUrl` take you directly to the relevant lead, property, or commission page.
- **Mark as Read / Mark All Read:** Marks individual notifications (`PATCH /api/agent/notifications`) or all notifications (`POST /api/agent/notifications/read-all`) as read and syncs the unread badge on the header bell (`AgentNotificationBell`).

---

## Chapter 14: My Profile & Security Settings (`/agent/profile`)

### 14.1 Editable vs. Read-Only Fields
- **Read-Only:** `agentCode` (with one-click copy button), `email`, `verificationStatus`, `defaultCommissionPct`, `createdAt`.
- **Editable:**
  - **Full Name** (`name`)
  - **Phone Number** (`phone`)
  - **Agency Name** (`agencyName`)
  - **Location City** (`locationCity`)
  - **Profile Headshot** (`photoUrl` — uploads via `/api/agent/kyc/upload` and saves via `PATCH /api/agent/profile`)

### 14.2 Changing Your Password
1. Scroll to the **Security / Change Password** section on `/agent/profile`.
2. Enter **Current Password**, **New Password**, and **Confirm New Password**.
3. Submit (`POST /api/agent/profile/change-password`).

---

## Chapter 15: Troubleshooting, Guardrails & Comprehensive FAQ

### 15.1 Common Issues & Resolutions

| Issue | Cause | Solution |
| :--- | :--- | :--- |
| **Submit Property is disabled / locked** | `verificationStatus` is not `VERIFIED` | Complete KYC upload at `/agent/verify-profile` and wait for Admin approval. |
| **Cannot edit an approved property** | Approved listings are locked to protect live data | Go to `/agent/properties` and click **Request Edit** with a note explaining the change. |
| **Cannot set lead status to `CONVERTED`** | `CONVERTED` is an Admin-only status | Set the lead to `DEAL_SUBMITTED` and submit the deal on `/agent/leads/{leadId}`; Admin marks it `CONVERTED` after closing. |
| **Error when setting lead to `LOST` or `NOT_INTERESTED`** | Outcome reason is mandatory | Provide an `outcomeReason` (and optional `outcomeNotes`) in the modal. |
| **Cannot see a lead mentioned by a colleague** | Leads are strictly scoped per agent (`assertLeadAccess`) | Only leads assigned to your `agentId` are visible. Contact Admin via `/agent/messages` if reassignment is needed. |
| **Large video upload fails** | Slow connection or file exceeds platform limit | Ensure stable connection; retry upload or paste a valid hosted URL if available. |

### 15.2 Quick Reference FAQ (For Vector Search / Chatbot Retrieval)

1. **Q: Where do I see the last conversation I had with a buyer lead (e.g., Ravi)?**
   - **A:** Go to `/agent/leads` and click the lead (or ask the AI Assistant, which looks up the lead in the live CRM database and redirects you directly to `/agent/leads/{leadId}`).
2. **Q: Why is `/agent/messages` not showing my buyer leads' chats?**
   - **A:** `/agent/messages` is only for **Agent-to-Admin support tickets**. Buyer lead communications and emails are inside `/agent/leads/{leadId}`.
3. **Q: How do I unlock `/agent/properties/new` to submit a property?**
   - **A:** Complete KYC verification at `/agent/verify-profile` by uploading your Government ID, Real Estate License, Profile Photo, and City.
4. **Q: What documents are mandatory to submit a property mandate?**
   - **A:** Three are mandatory: **Property Ownership Document**, **Property Owner ID**, and **Marketing Authorisation Agreement**. **Power of Attorney (Representative Authorisation)** is required only if signed by a representative.
5. **Q: What is the Apex platform fee on property mandates?**
   - **A:** The fixed Apex platform fee (`apexCommissionPct`) is `2.00%`, and your agent commission is assigned by Admin during review.
6. **Q: How do I recommend a property in a different currency to a buyer lead?**
   - **A:** On `/agent/leads/{leadId}`, use the **Property Recommendation & Multi-Currency Budget Explorer** or **AI Match**. It automatically converts inventory prices into the lead's budget currency.
7. **Q: How do I send an email directly to a lead from the CRM?**
   - **A:** Open `/agent/leads/{leadId}`, select channel `EMAIL` in the Communication form, optionally pick one of the 4 built-in templates (`intro`, `followup`, `recommendation`, `viewing`) or use the **Apex AI CRM Assistant**, check **Send Email**, and submit.
8. **Q: How do I submit a closed deal for commission?**
   - **A:** Open `/agent/leads/{leadId}`, go to **Submit Deal**, select the property, enter `actualSalePrice` and `saleCurrency`, and submit. Track payout status at `/agent/commissions`.
9. **Q: How do I update an expired Government ID or Real Estate License?**
   - **A:** Go to `/agent/documents` and click **Replace** on the Government ID or Real Estate License card.
10. **Q: How do I fix a property marked `CHANGES_REQUESTED`?**
    - **A:** Check `adminFeedbackNotes` on `/agent/dashboard` or `/agent/properties`, open `/agent/properties/{propertyId}`, apply the requested updates/documents, and resubmit.
11. **Q: Where can I view all Apex Pacific projects, full details, and pricing?**
    - **A:** Go to **`[All Projects](/agent/projects)`** in the Agent Portal to browse all published projects by country (`/agent/projects/{countrySlug}`) and open any project's full details and pricing (`/agent/projects/{countrySlug}/{slug}`). Do **not** contact Admin via `/agent/messages` just to view project listings or pricing.
