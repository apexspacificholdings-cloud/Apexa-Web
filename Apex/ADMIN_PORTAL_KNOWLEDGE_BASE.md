audience: internal admin team
portal: Apex Pacific Admin Portal
version: 2.0
scope: End-to-End Portfolio, CRM, Agent Network, Website CMS, Security Vault, Operations & AI Assistant Navigation Guide

# Apex Pacific Holdings — Admin Portal Complete End-to-End Knowledge Base

---

## Chapter 1: System Overview, Architecture & AI Chatbot Routing Rules

### 1.1 Purpose of This Knowledge Base
This document is the authoritative, end-to-end operational and navigation manual for the **Apex Pacific Holdings Internal Team** using the **Apex Admin Portal**. Because the Admin Portal spans 35+ specialized screens across Portfolio, Website CMS, Operations, and CRM, this guide provides exact routes, preconditions, role permissions, and workflow summaries so internal staff can jump directly to any section without searching through menus.

### 1.2 How the Admin AI Assistant Uses This Document
The Admin AI Assistant operates as an intelligent navigation and operations copilot:
1. **Direct Route Navigation (Static KB — This Document):** When an admin asks *"Take me to Agent Network"*, *"Where do I review agent property submissions?"*, or *"Give me the link to edit homepage video"*, the assistant returns the **exact verified `/admin/...` route**, explains what can be done there, and notes any role/permission requirements. It never invents or guesses URLs.
2. **Role-Aware Guidance:** The Admin Portal enforces Role-Based Access Control (RBAC) across 5 system roles (`SUPER_ADMIN`, `PROPERTY_MANAGER`, `CONTENT_EDITOR`, `ENQUIRY_ADVISOR`, `COMPLIANCE_OFFICER`). If a user cannot access or mutate a module, the assistant explains which role or permission is required.
3. **Critical Routing Distinctions (Never Confuse These):**
   - **Agent Network vs. Agent Leads vs. Agent Submissions:**
     - **Agent Network** (`/admin/agents`) = Manage agent profiles, create agents, inspect KYC dossiers, verify/suspend agents, impersonate agents.
     - **Agent Leads & Activity** (`/admin/agents/leads`) = Monitor per-agent lead performance, overdue follow-ups, and logged communications.
     - **Agent Submissions** (`/admin/submissions`) = Review property mandates submitted by agents (`PENDING_REVIEW`, `CHANGES_REQUESTED`, `EDIT_REQUESTED`, `APPROVED`, `REJECTED`) and verify 4 due-diligence documents.
   - **General Contact Messages vs. CRM Lead Messages:**
     - **Messages / Contact** (`/admin/messages` or `/admin/enquiries`) = General website enquiries, advisory tickets, and contact-form messages.
     - **Lead Messages** (`/admin/leads/messages`) = Buyer lead messages tied directly to CRM lead records (`/admin/leads/...`).
   - **Portfolio Sales & Revenue vs. CRM Deals & Revenue:**
     - **Sales & Revenue** (`/admin/sales-revenue`) = Completed property sales ledger with multi-currency summaries and CSV export (`CURRENT` or `OVERALL`).
     - **Deals & Revenue** (`/admin/leads/deals`) = CRM deals linked to buyer leads and agents, including verifying/closing agent-submitted deals.
   - **Current vs. Soldout vs. Deleted Projects:**
     - All three share `/admin/properties` differentiated by the `?tab=` query parameter: `?tab=current`, `?tab=sold`, and `?tab=archived`.
   - **Data Management Vault vs. Media Library:**
     - **Data Management** (`/admin/data-management`) = Encrypted document vault for Lead, Agent, and Project confidential files, master document types, and agent vault credentials.
     - **Media Library** (`/admin/media`) = Public/marketing property images, videos, and layouts stored in Cloudflare R2.

### 1.3 Master Route Map (All Admin Portal Pages)

| Sidebar Group | Module / Page | Exact URL Route | Primary Purpose |
| :--- | :--- | :--- | :--- |
| **Auth** | Admin Login | `/admin/login` | Sign in with admin email and password |
| **Portfolio** | Dashboard | `/admin` | Executive KPIs, website visits, portfolio valuation, deal volume, quick actions |
| **Portfolio** | Add Project | `/admin/properties/new` | Create a new luxury property listing/mandate |
| **Portfolio** | Current Project | `/admin/properties?tab=current` | Manage active/draft/published properties |
| **Portfolio** | Soldout Project | `/admin/properties?tab=sold` | View properties with completed/sold deals |
| **Portfolio** | Deleted Project | `/admin/properties?tab=archived` | View and restore soft-deleted/archived properties |
| **Portfolio** | Edit Property | `/admin/properties/{propertyId}` | Edit a specific property's specs, pricing, media, and status |
| **Portfolio** | Sales & Revenue | `/admin/sales-revenue` | Closed property sales ledger, currency breakdown, CSV export |
| **CRM (Leads)** | Lead Overview | `/admin/leads` | CRM command center: pipeline counts, urgent follow-ups, recent leads & messages |
| **CRM (Leads)** | All Leads | `/admin/leads/all` | Search, filter, create, assign, and manage all buyer leads |
| **CRM (Leads)** | Closed Leads | `/admin/leads/closed` | View converted/closed buyer leads |
| **CRM (Leads)** | Deleted Leads | `/admin/leads/deleted` | Audit soft-deleted leads and deletion reasons |
| **CRM (Leads)** | Lead Messages | `/admin/leads/messages` | View and reply to buyer messages linked to CRM leads |
| **CRM (Leads)** | Follow-ups | `/admin/leads/follow-ups` | Track overdue, due-today, and upcoming scheduled follow-ups |
| **CRM (Leads)** | Deals & Revenue | `/admin/leads/deals` | Review, verify, and close lead-linked & agent-submitted deals |
| **CRM (Leads)** | Reports | `/admin/leads/reports` | Lead conversion, source performance, and CRM analytics |
| **CRM (Agents)** | Agent Network | `/admin/agents` | Onboard agents, review KYC dossiers, verify/suspend, impersonate |
| **CRM (Agents)** | Agent Leads & Activity | `/admin/agents/leads` | Per-agent lead pipeline, overdue follow-ups, and communication activity |
| **CRM (Agents)** | Agent Submissions | `/admin/submissions` | Review agent-submitted property mandates, legal docs, and commissions |
| **Website CMS** | Settings Hub | `/admin/settings` | Central CMS directory & general platform configuration |
| **Website CMS** | Homepage Video | `/admin/homepage-video` | Manage master homepage background video & poster frame |
| **Website CMS** | Homepage Copy | `/admin/homepage` | Edit Unveil, Collection, Spaces in Round, and Private Advisory copy |
| **Website CMS** | One Team | `/admin/one-team` | Configure 4 architectural category cards, center video reel, and copy |
| **Website CMS** | Collection Media | `/admin/collection-media` | Hero videos & cover artwork for UAE, Thailand, Malaysia, Australia, Georgia |
| **Website CMS** | Countries Directory | `/admin/countries` | List and manage destination countries |
| **Website CMS** | New Country | `/admin/countries/new` | Add a new destination country |
| **Website CMS** | Edit Country | `/admin/countries/{countryId}` | Edit country tags, descriptions, region, and display order |
| **Website CMS** | Services | `/admin/services` | Manage advisory service categories (Luxury Villas, Commercial, etc.) |
| **Website CMS** | New Service | `/admin/services/new` | Create a new advisory service category |
| **Website CMS** | Edit Service | `/admin/services/{serviceId}` | Edit a specific advisory service and its deliverables |
| **Website CMS** | Featured Launches | `/admin/launches` | Curate and order properties in the pinned cinematic launch stack |
| **Website CMS** | Spaces in Round | `/admin/space-in-round` | Curate and order the 3D rotating carousel property cards |
| **Website CMS** | Insights & Articles | `/admin/insights` | Manage editorial articles and market insights |
| **Website CMS** | New Insight | `/admin/insights/new` | Create and publish a new insight article |
| **Website CMS** | Edit Insight | `/admin/insights/{insightId}` | Edit an existing insight article |
| **Website CMS** | Media Library | `/admin/media` | Browse, upload, and organize Cloudflare R2 media assets |
| **Website CMS** | AI Audit | `/admin/ai-usage` | Monitor AI calls, latency, cache hit rate, tokens, and error logs |
| **Operations** | Messages / Contact | `/admin/messages` (or `/admin/enquiries`) | Manage website enquiries, assign advisors, add internal notes, reply |
| **Operations** | Team Management | `/admin/users` | Create/manage internal admin users and assign RBAC roles |
| **Operations** | Data Management | `/admin/data-management` | Encrypted Vault for Lead/Agent/Project docs, Master Doc Types, Agent Credentials |
| **Operations** | Account Management | `/admin/account` | Update your own admin display name and change your password |

---

## Chapter 2: Authentication, Session Lifecycle & RBAC Permissions

### 2.1 Signing In & Out
- **Login (`/admin/login`):** Enter your admin email and password (`POST /api/admin/auth/login`). Upon authentication, an HTTP-only session cookie is issued and you are redirected to `/admin`.
- **Session Profile (`GET /api/admin/auth/me`):** `AdminShell.tsx` automatically verifies your session on every admin page and redirects unauthenticated requests to `/admin/login`.
- **Real-Time Alerts Poller (`/api/admin/live-check`):** Every 12 seconds, the shell polls for live counts of `pendingSubmissions`, `newEnquiries`, and `newLeadMessages`, updating sidebar badges and the header notification bell (`AdminNotificationBell`).
- **Sign Out:** Click Logout in the sidebar/profile menu (`POST /api/admin/auth/logout`).

### 2.2 System Roles & Access Levels (RBAC)
Managed in `/admin/users` (`src/lib/rbac.ts`):
1. **`SUPER_ADMIN`:** Complete unrestricted access across all modules, finances, deals, vault credential reveal, and user/role management.
2. **`PROPERTY_MANAGER`:** Manages property portfolio, launches, round spaces, media assets, leads, enquiries, data management, and deal closures.
3. **`CONTENT_EDITOR`:** Curates public property descriptions, media assets, homepage content, countries, One Team, collection media, and services.
4. **`ENQUIRY_ADVISOR`:** Handles client/investor enquiries, internal notes, replies, and CRM lead workflows.
5. **`COMPLIANCE_OFFICER`:** Read-only audit access to financial valuations, deals, analytics, enquiries, leads, reports, and data management.

---

## Chapter 3: Executive Dashboard (`/admin`)

### 3.1 Purpose
`/admin` is the executive command center displaying real-time portfolio health, website traffic, and operational alerts.

### 3.2 Key Metrics & Widgets
- **Website Visits:** Total qualifying visits, monthly visits, today's visits, and daily trend chart (visits, page views, project additions, deal closures).
- **Portfolio Valuation:** Total valuation grouped by currency (`byCurrency`) and by country (`byCountry`).
- **Completed Deal Volume:** Effective sales volume by currency and total completed deals count.
- **Total Projects & Spaces in Round Count:** Live inventory counts.
- **Operational Widgets:**
  - **Recent Enquiries Widget:** Latest client enquiries with read/unread status and quick links.
  - **Recent Activity Widget:** Audit trail of recent admin actions (`adminEmail`, `action`, `entityType`, `summary`).
  - **Quick Actions Widget:** One-click shortcuts to high-frequency workflows.

---

## Chapter 4: Portfolio & Property Management

### 4.1 Property Directory (`/admin/properties`)
Uses `?tab=` query parameters to segment inventory:
- **Current Projects (`/admin/properties?tab=current`):** Active, draft, and published listings. Supports searching, publishing/unpublishing, price updates, featured launch toggling, Spaces in Round toggling, closing a deal, and archiving.
- **Soldout Projects (`/admin/properties?tab=sold`):** Properties marked `hasCompletedDeal === true` with closed deal references, buyer info, and sale price.
- **Deleted / Archived Projects (`/admin/properties?tab=archived`):** Soft-deleted listings showing `archivedAt`, `archivedReason`, and `archivedBy`, with a **Restore** action.

### 4.2 Creating & Editing Properties
- **Add Project (`/admin/properties/new`):** Full property creation form (name, country, city, location line, specs, pricing/POA, media, editorial copy).
- **Edit Property (`/admin/properties/{propertyId}`):** Update all fields for an existing property, manage gallery images, and adjust publication/pricing status.

### 4.3 Sales & Revenue (`/admin/sales-revenue`)
- **Purpose:** Dedicated financial ledger of all closed property deals.
- **Features:**
  - Multi-currency summary cards (top currencies + total deal count).
  - Currency filter tabs and text search (by Deal Ref, Project Name, Buyer Name/Contact, or Closing Agent).
  - **CSV Export:** Download either the currently filtered view (`CURRENT`) or the complete ledger (`OVERALL`) with automatic formula-injection sanitization and per-currency totals.

---

## Chapter 5: CRM — Lead Management (`/admin/leads/...`)

### 5.1 Lead Overview (`/admin/leads`)
- **Pipeline Summary:** Counts for `NEW`, `IN_PROGRESS`, `QUALIFIED`, `CONVERTED`, `LOST`, total leads, active leads, and conversion rate.
- **Enquiry & Follow-Up Alerts:** Displays `newInterests`, `activeEnquiries`, and counts for `overdue`, `dueToday`, and `upcoming` follow-ups, plus an urgent follow-ups list.
- **Recent Activity:** Lists recent leads and recent buyer messages with direct links.

### 5.2 Lead Sub-Pages
- **All Leads (`/admin/leads/all`):** Master buyer lead directory. Search, filter by status/source/country, create manual leads, assign/reassign leads to agents, update status, log communications, and view full lead details.
- **Closed Leads (`/admin/leads/closed`):** Archive of converted/closed leads.
- **Deleted Leads (`/admin/leads/deleted`):** Audit view of soft-deleted leads (`isDeleted = true`) with deletion reason.
- **Lead Messages (`/admin/leads/messages`):** Centralized inbox for buyer messages linked to CRM leads. Supports reading, status updates, and replying directly (`POST /api/admin/leads/messages/{id}/reply`).
- **Follow-ups (`/admin/leads/follow-ups`):** Operational queue of scheduled follow-ups across all leads (filterable by overdue, due today, upcoming, completed).
- **Deals & Revenue (`/admin/leads/deals`):**
  - Tracks all CRM deals (`dealRef`, `effectivePrice`, `effectiveCurrency`, `baseEquivalent`, `submittedByAgent`, `closingDocs`).
  - **Verify & Close Deal:** Admins review agent-submitted deals (`DEAL_SUBMITTED`), choose whether to keep the property publicly visible (`keepPublicVisible`), and complete the deal—converting the lead to `CONVERTED` and marking the property sold.
- **Reports (`/admin/leads/reports`):** Analytical reports on lead sources, pipeline velocity, agent conversion rates, and revenue performance.

---

## Chapter 6: CRM — Agent Management

### 6.1 Agent Network (`/admin/agents`)
- **Purpose:** Complete lifecycle management for external/partner agents.
- **Key Actions:**
  - **Search & Filter:** Filter agents by `ALL`, `UNVERIFIED`, `PENDING_REVIEW`, `VERIFIED`, or `SUSPENDED`.
  - **Onboard New Agent:** Create an agent account (`name`, `email`, `phone`, `agencyName`, `locationCity`, `defaultCommissionPct`). Generates an `agentCode` and temporary password.
  - **Inspect Agent Dossier (`/admin/agents?id={agentId}`):** View KYC documents (Government ID, Real Estate License, Profile Photo), agency info, property count, and approve (`VERIFIED`) or suspend (`SUSPENDED`) the agent.
  - **Impersonate Agent:** (`POST /api/admin/agents/{id}/impersonate`) Allows authorized admins to open the Agent Portal session for troubleshooting.

### 6.2 Agent Leads & Activity (`/admin/agents/leads`)
- **Purpose:** Supervisor dashboard for monitoring how agents handle their assigned leads.
- **Metrics Shown Per Agent:** Total leads, new, in-progress, qualified, deal-submitted, converted, lost/unreachable, pending follow-ups, **overdue follow-ups**, and total logged communications.
- **Lead Drill-Down:** Inspect each assigned lead's recent communications, follow-ups, property interests, and deals.

### 6.3 Agent Submissions (`/admin/submissions`)
- **Purpose:** Mandate review queue for properties submitted by verified agents.
- **Submission Statuses:** `DRAFT`, `PENDING_REVIEW`, `CHANGES_REQUESTED`, `EDIT_REQUESTED`, `APPROVED`, `REJECTED`.
- **4 Standard Due-Diligence Document Categories:**
  1. `PROPERTY_OWNERSHIP_PROOF` (Mandatory — Title Deed / Land Registry)
  2. `PROPERTY_OWNER_ID` (Mandatory — Owner Passport / Emirates ID)
  3. `MARKETING_AUTHORISATION` (Mandatory — Signed Marketing Mandate)
  4. `REPRESENTATIVE_AUTHORISATION` (Optional/Conditional — Power of Attorney)
- **Review Actions:** Inspect pricing (`ownerExpectedPrice`, `apexCommissionPct`, `askingPriceNumeric`), assign `agentCommissionPct`, request missing documents (`/api/admin/submissions/{id}/request-docs`), or **Approve / Request Changes / Reject** (`/api/admin/submissions/{id}/review`) with `adminFeedbackNotes`.

---

## Chapter 7: Website CMS & AI Audit

All Website CMS pages share a top sub-navigation bar (`CMS_SUB_TABS` in `AdminShell.tsx`) for fast switching:

- **Settings Hub (`/admin/settings`):** Directory of all 9 CMS sections plus general platform settings (Platform Name, Default Currency, Inquiry Notifications).
- **Homepage Video (`/admin/homepage-video`):** Manage master homepage background video, poster frame, and player settings.
- **Homepage Copy (`/admin/homepage`):** Edit editorial headings and descriptions for Unveil, Collection, Spaces in Round, and Private Advisory sections.
- **One Team (`/admin/one-team`):** Configure the 4 architectural category cards, center video reel, and section copy.
- **Collection Media (`/admin/collection-media`):** Manage independent hero videos and cover artwork for UAE, Thailand, Malaysia, Australia, and Georgia.
- **Countries Directory (`/admin/countries`, `/admin/countries/new`, `/admin/countries/{id}`):** Edit country tags, descriptions, regional classifications, and display ordering.
- **Services (`/admin/services`, `/admin/services/new`, `/admin/services/{id}`):** Manage advisory services (Luxury Villas, Commercial, Sky Residences, Waterfront) and deliverables.
- **Featured Launches (`/admin/launches`):** Curate properties for the pinned cinematic scroll stack and set `launchOrder`.
- **Spaces in Round (`/admin/space-in-round`):** Curate the 3D rotating carousel cards and set `spaceOrder`.
- **Insights & Articles (`/admin/insights`, `/admin/insights/new`, `/admin/insights/{id}`):** Author, edit, and publish market insight articles (automatically synced to AI KnowledgeChunks when published).
- **Media Library (`/admin/media`):** Browse, inspect, upload, and organize all images, videos, and layouts in Cloudflare R2.
- **AI Audit (`/admin/ai-usage`):** Live observability across Vision AI, Copy/SEO, CRM Drafts, Insights, and MCP Tools. Shows total calls, success/rejected/error counts, cache hit rate, average latency, prompt/completion tokens, and filterable recent logs (`ALL`, `SUCCESS`, `REJECTED`, `ERROR`).

---

## Chapter 8: Operations, Security Vault & Team Management

### 8.1 Messages / Contact (`/admin/messages` & `/admin/enquiries`)
- Both `/admin/messages` and `/admin/enquiries` render the **Enquiries Management** desk (`EnquiriesManagementClient`).
- **Capabilities:** View incoming website enquiries and agent advisory tickets (`enquiryRef`), assign an `assignedAdmin`, add internal admin `notes`, send `replies`, and close/reopen enquiries.

### 8.2 Team Management (`/admin/users`)
- View all internal admin accounts, active status, last login timestamp, and assigned role.
- **Create Admin User:** Provide Name, Email, Password, and assign one of the 5 RBAC roles (`SUPER_ADMIN`, `PROPERTY_MANAGER`, `CONTENT_EDITOR`, `ENQUIRY_ADVISOR`, `COMPLIANCE_OFFICER`).
- **Delete / Manage Users:** Remove or update internal team accounts (requires `USERS:MANAGE_ROLES` / `SUPER_ADMIN`).

### 8.3 Data Management & Security Vault (`/admin/data-management`)
- **4 Core Tabs:**
  1. `LEAD` — Confidential documents scoped to buyer leads.
  2. `AGENT` — Confidential agent compliance documents & **Agent Vault Credentials** (reset or reveal encrypted credentials with `VAULT_CREDENTIALS:REVEAL` permission).
  3. `PROJECT` — Confidential property/project documents.
  4. `MASTER` — Manage **Master Document Types** (`code`, `name`, `scope`, `isRequired`, `isConfidential`, `isActive`, `sortOrder`).
- **Features:** Encrypted upload to R2, download/preview, archive/delete, and vault sync (`/api/admin/data-management/sync`).

### 8.4 Account Management (`/admin/account`)
- Update your own administrator Display Name (`name`) and change your login password (`currentPassword`, `newPassword`, `confirmPassword`) via `PATCH /api/admin/auth/me`.

---

## Chapter 9: Quick Reference Navigation FAQ (For Internal Chatbot Retrieval)

1. **Q: Give me the link to visit Agent Network / manage agents.**
   **A:** Go to `/admin/agents` (**CRM -> Agent Management -> Agent Network**). To open a specific agent's dossier directly, use `/admin/agents?id={agentId}`.

2. **Q: Where do I see agent performance, agent leads, or overdue follow-ups?**
   **A:** Go to `/admin/agents/leads` (**CRM -> Agent Management -> Agent Leads & Activity**).

3. **Q: Where do I approve or review property mandates submitted by agents?**
   **A:** Go to `/admin/submissions` (**CRM -> Agent Management -> Agent Submissions**).

4. **Q: Where do I add a new property or project?**
   **A:** Go to `/admin/properties/new` (**Portfolio -> Add Project**).

5. **Q: Where do I view Current, Soldout, or Deleted/Archived properties?**
   **A:** All three are under `/admin/properties`:
   - Current Projects: `/admin/properties?tab=current`
   - Soldout Projects: `/admin/properties?tab=sold`
   - Deleted / Archived Projects: `/admin/properties?tab=archived`

6. **Q: Where do I check completed sales revenue and download a CSV report?**
   **A:** Go to `/admin/sales-revenue` (**Portfolio -> Sales & Revenue**).

7. **Q: Where do I verify and close a deal submitted by an agent for a buyer lead?**
   **A:** Go to `/admin/leads/deals` (**CRM -> Lead Management -> Deals & Revenue**).

8. **Q: What is the difference between `/admin/messages` and `/admin/leads/messages`?**
   **A:** `/admin/messages` (alias `/admin/enquiries`) is for general website contact enquiries and agent advisory tickets. `/admin/leads/messages` is specifically for buyer messages linked to CRM Lead records.

9. **Q: Where do I find all buyer leads, closed leads, deleted leads, or follow-ups?**
   **A:**
   - Lead Overview: `/admin/leads`
   - All Leads: `/admin/leads/all`
   - Closed Leads: `/admin/leads/closed`
   - Deleted Leads: `/admin/leads/deleted`
   - Follow-ups: `/admin/leads/follow-ups`
   - Lead Reports: `/admin/leads/reports`

10. **Q: Where do I upload or manage confidential documents and agent vault credentials?**
    **A:** Go to `/admin/data-management` (**Operations -> Data Management**).

11. **Q: Where do I manage public images and videos in Cloudflare R2?**
    **A:** Go to `/admin/media` (**Website CMS -> Media Library**).

12. **Q: Where do I edit the homepage video, homepage copy, One Team, or Spaces in Round?**
    **A:**
    - Homepage Video: `/admin/homepage-video`
    - Homepage Copy: `/admin/homepage`
    - One Team: `/admin/one-team`
    - Spaces in Round: `/admin/space-in-round`
    - Featured Launches: `/admin/launches`
    - Collection Media: `/admin/collection-media`
    - All CMS links are also indexed at `/admin/settings`.

13. **Q: Where do I add a new admin team member or change someone's role?**
    **A:** Go to `/admin/users` (**Operations -> Team Management**).

14. **Q: Where do I check AI usage, token counts, or AI errors?**
    **A:** Go to `/admin/ai-usage` (**Website CMS -> AI Audit**).

15. **Q: Where do I change my own admin name or password?**
    **A:** Go to `/admin/account` (**Operations -> Account Management**).
