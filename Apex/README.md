<div align="center">

# APEX PACIFIC HOLDINGS
### Institutional-Grade Ultra-Luxury Architectural & Real Estate Platform

[![Next.js](https://img.shields.io/badge/Next.js-15.5-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.0-61DAFB?style=for-the-badge&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-3178C6?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.7-38B2AC?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com/)
[![Prisma](https://img.shields.io/badge/Prisma-6.19-2D3748?style=for-the-badge&logo=prisma)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?style=for-the-badge&logo=postgresql)](https://www.postgresql.org/)
[![Cloudflare R2](https://img.shields.io/badge/Cloudflare_R2-Storage-F38020?style=for-the-badge&logo=cloudflare)](https://www.cloudflare.com/products/r2/)
[![GSAP](https://img.shields.io/badge/GSAP-3.15-88CE02?style=for-the-badge&logo=greensock)](https://gsap.com/)

<p align="center">
  <b>A bespoke, high-performance web platform engineered for ultra-high-net-worth individuals (UHNWIs), family offices, and institutional investors seeking premier architectural masterpieces and private real estate assets across global luxury capitals.</b>
</p>

[Key Features](#-key-features) • [System Architecture](#-system-architecture) • [Tech Stack](#-technical-stack) • [Database Model](#-database-schema--data-model) • [Getting Started](#-getting-started) • [Deployment](#-deployment--operations)

---

</div>

## 🏛️ Purpose of the Project

**Apex Pacific Holdings** is an international luxury real estate development, private advisory, and asset acquisition firm operating across tier-1 luxury hubs including **Dubai, Bangkok, Langkawi (Malaysia), Sydney (Australia), and Tbilisi (Georgia)**.

The platform delivers an editorial *haute-horlogerie* digital experience that replaces traditional catalog-based real estate interfaces with cinematic, story-driven architectural exhibitions. It pairs luxury visual storytelling (4K art-directed video reels, 3D perspective carousels, GSAP ScrollTrigger overlay stages) with enterprise-grade infrastructure (RBAC administrative control, direct-to-cloud presigned S3 media pipelines, transactional lead pipelines, and strict DPDP/GDPR-compliant security).

---

## 🌟 Key Features

### 1. Cinematic Public Experience
- **GSAP ScrollTrigger Master Pinned Overlay Stack**: Multi-stage pinned viewport transitions (`Hero Video` ➔ `Specs & Narrative` ➔ `Bespoke Spaces 3D Carousel` ➔ `Private Acquisition Desk`) offering a seamless card-deck layering effect on desktop and mobile.
- **Adaptive Art-Directed Video Streaming**: Dynamic video resolution switching between high-bitrate desktop 16:9 reels and mobile portrait cuts, backed by instant-load WebP/AVIF fallback posters.
- **Bespoke Spaces 3D Interactive Carousel**: Touch-pan-y swipe-enabled carousel rendering custom space photography with dynamic depth transforms, ambient backdrops, and synchronized architectural narratives.
- **21.dev GatewayFlow Constellation Canvas**: Real-time generative particle canvas framing property technical specifications, asking prices, and architectural highlights.
- **Spaces in the Round**: Spherical 3D architectural showcase highlighting signature private sanctums and estate zones.
- **Global Collection & Destination Directory**: Multi-country browsing with ISO currency handling, numeric price formatting, Price-on-Application (POA) flags, and Google Maps coordinate routing.
- **Private Acquisition Desk**: Secure client ingestion pipeline with honeypot spam protection, client-side phone sanitization, Zod payload validation, and automated `APX-CONFIDENTIAL` tracking reference generation.

### 2. Enterprise Administrative Suite (`/admin`)
- **Role-Based Access Control (RBAC)**: Fine-grained permissions across modules (`PROPERTIES`, `DEALS`, `ENQUIRIES`, `USERS`, `ANALYTICS`) powered by cryptographically signed JWT sessions (`jose` HS256) stored in HttpOnly secure cookies.
- **Property Lifecycle & CMS Engine**: Full lifecycle state management (Draft, Published, Unlisted, Acquired) with soft-delete archiving and instant audit restoration.
- **Direct-to-Cloud S3 Media Pipeline**: Direct client-to-Cloudflare R2 binary streaming using pre-signed upload URLs (`@aws-sdk/s3-request-presigner`), supporting assets up to 500MB without burdening server compute.
- **Automated Media Pruning CLI (`npm run prune:r2`)**: Background garbage collector identifying and purging orphaned R2 bucket assets not referenced in active database rows.
- **Confidential Enquiry & Broker CRM**: Lead assignment pipeline, internal brokerage notes, direct client email replies, and status tracking.
- **Deal Management & Valuation Snapshots**: Private transaction recording, buyer assignment, and historical property valuation audit logging.
- **Interactive OpenAPI Documentation (`/scalar`)**: Built-in Scalar API reference visualizing all internal and public endpoints.

---

## 🏗️ System Architecture

The platform follows a modular, decoupled multi-tier architecture built on the Next.js 15 App Router:

```
+---------------------------------------------------------------------------------------------------------+
|                                        APEX PACIFIC HOLDINGS                                            |
+---------------------------------------------------------------------------------------------------------+
|  [PRESENTATION LAYER]           [APPLICATION TIER]            [DATABASE TIER]       [CLOUDFLARE TIER]   |
|                                                                                                         |
|  +---------------------+      +---------------------+      +-------------------+   +------------------+ |
|  | Public Web App      | ===> | Next.js API Gateway | ===> | PostgreSQL 16 DB  |   | Cloudflare Edge  | |
|  | (React 19 / GSAP)   |      | Route Handlers/Auth |      | Prisma ORM (6.19) |   | CDN Media Cache  | |
|  +---------------------+      +---------------------+      +-------------------+   +------------------+ |
|            ^                             ^                           ^                      ^           |
|            |                             |                           |                      |           |
|  +---------------------+                 |                           |                      |           |
|  | Admin CMS Portal    | ================+                           |                      |           |
|  | RBAC & Dashboard    |                                             |                      |           |
|  +---------------------+                                             |                      |           |
|            |                                                         |                      |           |
|            | Presigned S3 Authorization                              |                      |           |
|            v                                                         |                      |           |
|  +---------------------+                                             |                      |           |
|  | Direct Binary PUT   | =================================================================> | Cloudflare R2    |
|  | (Up to 500MB Video) |                                                                    | Object Storage   |
|  +---------------------+                                                                    +------------------+
+---------------------------------------------------------------------------------------------------------+
```

---

## 💻 Technical Stack

### Frontend & Client Tier
| Technology | Version | Purpose |
| :--- | :--- | :--- |
| **Next.js** | `15.5+` | React framework with App Router, streaming SSR, Server Components & Route Handlers |
| **React** | `19.0` | Concurrent UI library, isomorphic layout effects, and React Server Components |
| **TypeScript** | `5.0+` | End-to-end static typing across database schemas, APIs, and client components |
| **Tailwind CSS** | `3.7+` | Utility-first styling with custom luxury color tokens (`#FBF9F6`, `#040810`, `#7DD3FC`) |
| **GSAP & ScrollTrigger** | `3.15` | High-performance pinned stacked card overlays and cinematic scrubbed scroll timelines |
| **Framer Motion / Motion**| `12.4 / 14.9` | Smooth component mounting, 3D perspective transforms, and exit animations |
| **Lenis** | `1.3+` | Inertial smooth scrolling normalized across all desktop and mobile browsers |
| **Embla Carousel** | `8.6` | Lightweight, physics-based touch carousel with autoplay support |
| **Typography** | Google Fonts | **Bodoni Moda** (Display Serif), **Inter** (Body text), **DM Mono** (Financial badges) |

### Backend, Database & Cloud Tier
| Technology | Version | Purpose |
| :--- | :--- | :--- |
| **PostgreSQL** | `16.x` | Relational database engine with ACID compliance and composite indexing |
| **Prisma ORM** | `6.19` | Next-generation type-safe database ORM and migration engine |
| **Cloudflare R2** | AWS S3 API | Zero-egress cost distributed object storage for 4K video reels and gallery imagery |
| **@aws-sdk/client-s3** | `3.1160+` | S3 SDK for Cloudflare R2 bucket operations and presigned URL generation |
| **Jose** | `6.2` | Cryptographically signed JSON Web Token (JWT) session generation and verification |
| **Bcryptjs** | `3.0` | Salting and hashing for administrative authentication credentials |
| **Zod** | `4.6` | Runtime payload and schema validation for API routes and form submissions |
| **Nodemailer** | `10.3` | Dual-delivery transactional email service with bespoke HTML luxury templates |
| **Scalar** | `0.12` | Interactive API documentation viewer served directly from OpenAPI specifications |

---

## 🗄️ Database Schema & Data Model

The database is structured into 9 modular operational domains:

```
┌──────────────────┐       ┌─────────────────┐       ┌────────────────────────┐
│    AdminUser     │──────<│    AdminRole    │>─────<│    AdminPermission     │
└──────────────────┘       └─────────────────┘       └────────────────────────┘
         │
         ├───< Deal (Closed acquisitions & transaction volume)
         ├───< AdminActivityLog (Audit trail of administrative actions)
         └───< Property (Archived & restored audit references)

┌──────────────────┐       ┌─────────────────┐       ┌────────────────────────┐
│     Country      │──────<│    Property     │>─────<│     PropertyImage      │
└──────────────────┘       └─────────────────┘       └────────────────────────┘
                                    │                           (Bespoke Spaces)
                                    ├───< MediaAsset (R2 storage tracking)
                                    ├───< PropertyService (Aviation, Advisory)
                                    ├───< Enquiry (Private client inquiries)
                                    └───< PropertyValuationSnapshot (Audits)
```

### Core Models Overview:
1. **`Property`**: Central entity storing textual display copy, structured numeric financials (`askingPriceNumeric`, `askingCurrency`, `isPOA`), geospatial coordinates (`latitude`, `longitude`, `mapUrl`), media keys, and decoupled lifecycle flags (`isPublished`, `isDraft`, `isPubliclyVisible`, `isArchived`).
2. **`PropertyImage`**: Bespoke architectural spaces gallery with custom descriptions, sort order, and cover attributes.
3. **`Country`**: Luxury regional destination hubs (Dubai, Thailand, Malaysia, Australia, Georgia) with dynamic currencies and collection media.
4. **`Enquiry` & `EnquiryReply`**: Private client lead management, broker assignments, confidential internal notes, and email reply chains.
5. **`Deal` & `DealFinancialAdjustment`**: Real estate acquisition records with audit authorization for price adjustments.
6. **`MediaAsset` & `CollectionMedia`**: Registry of uploaded files in Cloudflare R2, tracking MIME types, file sizes, and entity associations.

---

## 📁 Repository Structure

```
ApexaHoldings/
├── .agents/                    # Multi-agent workflow and skill configurations
├── Architecture Daigram/       # Interactive system architecture diagrams & PNGs
│   ├── apex-architecture.html  # Standalone interactive Archify architecture viewer
│   └── apex-architecture.png   # High-resolution architectural topology diagram
└── Apex/                       # Primary Next.js web application
    ├── public/                 # Static assets, fallback media, SVG icons
    ├── prisma/                 # Database schema, seed data, and migration history
    │   ├── schema.prisma       # Complete PostgreSQL schema specification
    │   └── seed_safe.ts        # Idempotent database seeder
    ├── scripts/                # Infrastructure maintenance scripts
    │   └── prune_orphaned_r2.ts # Cloudflare R2 garbage collection utility
    ├── src/
    │   ├── app/                # App Router pages and API route handlers
    │   │   ├── (public)/       # Client-facing pages (Home, Collection, Services, Contact)
    │   │   │   ├── collection/[country]/        # Destination showcases
    │   │   │   ├── collection/[country]/[slug]/ # Cinematic property detail page
    │   │   │   └── services/[slug]/             # Advisory & service offerings
    │   │   ├── admin/          # Secure administrative dashboard & CMS modules
    │   │   ├── api/            # API endpoints (Auth, Properties, Enquiries, Media, R2)
    │   │   └── scalar/         # Scalar OpenAPI interactive documentation
    │   ├── components/         # Reusable React components
    │   │   ├── property-detail/# Master pinned overlay stack (CinematicPropertyDetail)
    │   │   ├── ui/             # CircularTestimonials, GatewayFlow canvas, buttons, inputs
    │   │   └── layout/         # Navigation, hamburger menu, and legal footers
    │   ├── lib/                # Shared utilities, Prisma client, S3 client, auth guards
    │   └── types/              # TypeScript interface definitions
    ├── tests/                  # Automated test suites
    │   ├── admin/              # CMS, Portfolio, and RBAC security test suites
    │   ├── client/             # Frontend rendering, enquiries, and service tests
    │   └── infra/              # Database integrity, R2 storage, and SMTP tests
    ├── package.json            # Node.js dependencies and operational scripts
    └── tailwind.config.ts      # Custom theme tokens, font families, and keyframes
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js**: `v20.x` or later (LTS recommended)
- **PostgreSQL**: `v16.x`
- **Package Manager**: `npm` or `pnpm`
- **Cloudflare R2 Bucket**: Account ID, Access Key ID, and Secret Key

### 2. Environment Configuration
Navigate to the `Apex/` directory and create a `.env` file based on `.env.example`:

```bash
cd Apex
cp .env.example .env
```

Fill in the required configuration keys:
```env
# Database
DATABASE_URL="postgresql://postgres:PASSWORD@localhost:5432/apex"

# Authentication & Sessions
JWT_SECRET="your-super-secret-jwt-key"
ADMIN_SESSION_MAX_AGE=86400

# Cloudflare R2 Media Storage
R2_ACCOUNT_ID="your-cloudflare-account-id"
R2_ACCESS_KEY_ID="your-r2-access-key-id"
R2_SECRET_ACCESS_KEY="your-r2-secret-access-key"
R2_BUCKET_NAME="apex-media"
R2_PUBLIC_URL="https://pub-your-bucket-id.r2.dev"

# Email Delivery (SMTP)
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=587
SMTP_USER="your-email@domain.com"
SMTP_PASS="your-app-password"
ADMIN_EMAIL="admin@apexpacificholdings.com"
EMAIL_FROM="Apex Pacific Holdings <noreply@apexpacificholdings.com>"

# Initial Super Admin Seed Credentials
INITIAL_ADMIN_EMAIL="admin@apexpacificholdings.com"
INITIAL_ADMIN_PASSWORD="Admin@Apex2025!"
INITIAL_ADMIN_NAME="Super Administrator"

# Site Configuration
NEXT_PUBLIC_SITE_URL="http://localhost:3000"
```

### 3. Installation & Database Setup
```bash
# Install dependencies
npm install

# Push database schema
npx prisma db push

# Generate Prisma Client
npx prisma generate

# Seed baseline destinations, properties, and Super Admin user
npm run seed
```

### 4. Running the Development Server
```bash
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.  
To access the Admin CMS, visit **[http://localhost:3000/admin](http://localhost:3000/admin)**.

---

## 🛠️ Operational Commands

All commands are executed from the `Apex/` root directory:

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts local Next.js development server with hot-reload |
| `npm run build` | Compiles optimized Next.js production build and checks types |
| `npm run start` | Starts Next.js production server |
| `npm run lint` | Runs ESLint analysis across TypeScript and JSX source files |
| `npm run seed` | Seeds database with initial administrative accounts, destinations, and properties |
| `npm run prune:r2` | Dry-run check for orphaned media assets in Cloudflare R2 |
| `npx tsx scripts/prune_orphaned_r2.ts --execute` | Permanently deletes orphaned media files from Cloudflare R2 bucket |
| `npm run test` | Runs comprehensive end-to-end test runner |
| `npm run test:admin` | Executes all administrative CMS, deal management, and RBAC test suites |
| `npm run test:client` | Executes all client portfolio, homepage, and enquiry ingestion tests |
| `npm run test:infra` | Tests database integrity, Cloudflare R2 storage connection, and SMTP health |

---

## 🔒 Security, Compliance & Optimization

- **DPDP & GDPR Compliance**: All client inquiries require explicit cryptographic consent logging, privacy policy acknowledgment, and support client data erasure rights.
- **Honeypot & Rate Limiting**: Enquiry endpoints employ invisible honeypot trap fields (`formHoneypot`) and IP-based rate limiting to eliminate bot spam.
- **Zero-Trust Administrative Middleware**: All `/admin` routes (except `/admin/login`) are protected by Edge middleware enforcing valid, unexpired, signed JWT tokens.
- **Pre-Signed Upload Isolation**: File uploads bypass application servers completely via short-lived, pre-signed AWS S3 `PutObject` authorization headers, protecting against memory exhaustion attacks.
- **Database Composite Indexing**: High-traffic read paths (e.g., country collections, featured launches, spaces-in-the-round) utilize audited composite B-Tree indexes for sub-25ms response times under load.

---

## 📄 License & Ownership

Copyright © 2026 **Apex Pacific Holdings**. All rights reserved.  
*All property listings, architectural renderings, photography, and brand assets are the exclusive property of Apex Pacific Holdings and its development partners.*
