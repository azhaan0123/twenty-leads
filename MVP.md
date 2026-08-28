# Twenty-Leads CRM: Custom MVP Architecture & Specification Document

> **Full Specification Available at**: [`MVP_SPECIFICATION.md`](file:///c:/Users/azhaa/Desktop/twenty-leads/MVP_SPECIFICATION.md)

---

## 📌 Executive Summary

This MVP combines the **foundational framework of Twenty CRM** (NestJS, GraphQL, TypeORM/Metadata Engine, Redis/BullMQ worker queues, PostgreSQL 16, and modern React + Emotion UI) with the **complete healthcare & DPC domain logic of Leads CRM** (`Leads_CRM-main`).

---

## 🏗️ Architecture Synthesis

```
┌──────────────────────────────────────────────────────────────────────────────────┐
│                           Twenty-Leads Custom CRM                                │
├──────────────────────────────────────────────────────────────────────────────────┤
│  ┌────────────────────────────────────────────────────────────────────────────┐  │
│  │                              Frontend (React)                              │  │
│  │   • Twenty UI Core (Emotion + Recoil/Apollo + Command K)                   │  │
│  │   • DPC Theme & Dynamic Palette Engine (Preset & Custom Hex)               │  │
│  │   • Healthcare KPI Cards with Day-over-Day Trends                          │  │
│  │   • Kanban Pipeline & Dynamic Table Views with Stage Transitions           │  │
│  │   • Lead Detail Drawer + Interactive Activity Timeline                     │  │
│  │   • Smart CSV/Excel Import Wizard (Inspection & Auto-Mapping)               │  │
│  │   • Drip Sequence Composer & Practice SMTP / Schedule Settings             │  │
│  └─────────────────────────────────────┬──────────────────────────────────────┘  │
│                                        │ GraphQL / REST                          │
│  ┌─────────────────────────────────────▼──────────────────────────────────────┐  │
│  │                           Backend Core (NestJS)                            │  │
│  │   • Dynamic Metadata & Schema Engine (Custom Objects & Fields)             │  │
│  │   • Monotonic Sequence Generator (`L001...`)                               │  │
│  │   • AES-256 GCM Encrypted Vault for Clinic SMTP Credentials                │  │
│  │   • Deduplication Service (Phone / Email / Reference ID)                   │  │
│  │   • Real-Time Google BigQuery Streaming Listener (post-mutation hooks)     │  │
│  └───────────────────┬──────────────────────────────────┬─────────────────────┘  │
│                      │                                  │                        │
│  ┌───────────────────▼─────────────┐   ┌────────────────▼─────────────────────┐  │
│  │       PostgreSQL (pg16)         │   │          Redis + BullMQ              │  │
│  │   • Workspace multi-tenant DB   │   │   • Daily Drip Scheduler (Timezones) │  │
│  │   • Standard & Custom Metadata  │   │   • Async Email Dispatch Engine      │  │
│  │   • `Lead`, `Config`, `Logs`    │   │   • BigQuery Batch Retries           │  │
│  └─────────────────────────────────┘   └──────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────────────┘
```

---

## 🔑 Key Features Mapped to Twenty Architecture

1. **Lead Pipeline & Funnel**: `W1-Day1` $\rightarrow$ `W1-Day3` $\rightarrow$ `W1-Day7` $\rightarrow$ `W1-Day14` $\rightarrow$ `SIGNED_UP` / `OPTED_OUT` / `NON_RESPONSIVE` mapped to Twenty Kanban and Table views.
2. **Monotonic Lead Sequence ID**: `L001`, `L002`... sequence generator preserved via transactional sequence service.
3. **Automated DPC Drip Email Engine**: BullMQ background jobs dispatching 4-stage healthcare copy with token replacement (`{{firstName}}`) over encrypted clinic SMTP.
4. **Smart CSV/Excel Ingestion**: Fuzzy column normalization, duplicate detection, unmapped column preservation in `extraData`, and dry-run preview (`inspect_only`).
5. **Real-time BigQuery Streaming**: Asynchronous event listener streaming mutations directly to `crm_leads` with `insertId` deduplication.
6. **Encrypted Practice SMTP Vault**: AES-256 GCM authenticated encryption at rest for clinic email tokens.
7. **KPI Dashboard**: Real-time conversion statistics with day-over-day trends calculated from daily snapshots.

---

📖 *For the full detailed technical breakdown, schema definitions, service blueprints, and migration code, please view [`MVP_SPECIFICATION.md`](file:///c:/Users/azhaa/Desktop/twenty-leads/MVP_SPECIFICATION.md).*
