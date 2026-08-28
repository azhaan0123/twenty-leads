# Twenty-Leads CRM: Custom MVP Architecture & Specification Document

---

## 1. Executive Summary & Vision

The objective of this project is to build a **tailored, enterprise-grade Direct Primary Care (DPC) & Healthcare Lead CRM** by synthesizing:
1. **Foundational Architecture of [Twenty CRM](https://github.com/twentyhq/twenty)**: A modern, metadata-driven, multi-tenant CRM architecture powered by **NestJS**, **GraphQL (Apollo)**, **PostgreSQL** with dynamic object metadata, **Redis & BullMQ** worker queues, and a modern **React + Emotion/styled Design System**.
2. **Domain Logic, Schema & Features of [Leads_CRM-main](file:///c:/Users/azhaa/Desktop/twenty-leads/Leads_CRM-main)**: The full healthcare domain logic, lead pipeline stages (`W1-Day1` through `SIGNED_UP`), automated drip sequences with DPC templates, smart CSV/XLSX spreadsheet importer with dry-run inspection, clinic SMTP credential management with encryption, real-time Google Cloud BigQuery streaming synchronization, daily metrics snapshots, and clinic-tailored KPI dashboards.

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

## 2. Comparative Codebase Analysis

### 2.1 Existing Leads CRM (`Leads_CRM-main`)

| Layer | Implementation in `Leads_CRM-main` | Strengths | Constraints / Areas for Improvement |
| :--- | :--- | :--- | :--- |
| **Backend Framework** | Django 5.1 + Django REST Framework | Mature ORM, built-in admin, quick setup | Monolithic endpoints, synchronous email dispatch blocking requests, lack of dynamic schema extensibility |
| **Database & Models** | SQLite (dev) / PostgreSQL (prod), models in `email_outreach/models.py` | Well-defined DPC fields (`nurture_status`, `activities_json`, `extra_data`), monotonic `LeadSequence` | Fixed relational tables; adding custom fields requires Django migrations |
| **Drip Automation** | DRF view + manual trigger or simple single-thread schedule | Pre-crafted DPC nurture copy (`W1-Day1` to `W1-Day14`), personalized token replacement | Lacks robust multi-worker distributed queueing, retries, and job tracking |
| **Data Ingestion** | `email_outreach/views/imports.py` (Pandas/openpyxl) | Dry-run `inspect_only` mode, fuzzy header normalization, preserves unmapped columns in `extra_data` | Memory-heavy for large files, handled directly in web process |
| **Security & Secrets** | `EncryptedCharField` using Fernet (AES-128 CBC + HMAC) | Encryption at rest for practice SMTP passwords | Hardcoded or env-based single key; no fine-grained role-based access control |
| **Integrations** | `BigQueryCRMService` via Google Cloud Python SDK | Streaming buffer insert with deduplication `row_ids` | Direct synchronous call in Django `post_save` signal can slow down API responses |
| **Frontend UI** | Single 2,600-line `App.jsx` + `App.css` + Material UI | Rich features: Kanban, dynamic theme colorizer, modals, timeline feed | Hard to maintain as a single monolithic file; lacks modular component abstractions and global state caching |

---

### 2.2 Twenty CRM Foundational Framework (`twentyhq/twenty`)

| Layer | Architecture in Twenty | How it Elevates the Leads CRM |
| :--- | :--- | :--- |
| **Metadata Engine** | Dynamic Object & Field Metadata (TypeScript / TypeORM / NestJS) | Allows defining `Lead`, `ClinicSMTPConfig`, `DPCPreference` as dynamic or standard workspace objects, enabling custom fields on the fly without database migrations. |
| **Data Layer & API** | PostgreSQL with schema isolation per workspace, auto-generated GraphQL queries/mutations & REST endpoints | Instant real-time subscriptions, filtering, sorting, pagination, and relational queries across all lead data. |
| **Worker & Automation** | Redis + BullMQ (`twenty-worker`), cron triggers, action runners | Distributed, fault-tolerant execution of daily drip sequences across US timezones, automatic retries, and background BigQuery batch synchronization. |
| **Frontend Architecture** | Modern React + Emotion + Recoil + Apollo Client + `@twentyhq/ui` | Modular component hierarchy, native command bar (`Cmd+K`), configurable views (Table, Kanban Board, Calendar, Detail Page), and responsive UI tokens. |
| **Activity & Timelines** | Native `TimelineActivity`, `Note`, `Task`, `MessageChannel` entities | Replaces ad-hoc `activities_json` arrays with structured, relational timeline events, notes, emails, and audit logs. |

---

## 3. Detailed Data Models & Metadata Schema

### 3.1 Custom Object: `DPCLead` (or extending Twenty's `Person` / `Lead` Object)

| Field Name | Type | Options / Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | Primary Key, Auto-generated | Internal unique identifier |
| `leadRefId` | `Text` | Unique, Indexed (e.g. `L001`, `L002`) | Monotonically increasing human-readable Lead Reference ID |
| `sourceTab` | `Select` | `COMMUNITY`, `EMPLOYER`, `WEBSITE`, `MANUAL`, `REFERRAL` | Origin category for segmentation |
| `firstName` | `Text` | Required | First name of the prospective member |
| `lastName` | `Text` | Optional | Last name of the prospective member |
| `sex` | `Select` | `MALE`, `FEMALE`, `OTHER`, `PREFER_NOT_TO_SAY` | Gender / biological sex demographic |
| `city` | `Text` | Optional | City of residence |
| `phone` | `Phone` | Indexed, Cleaned standard format | Contact phone number (used for duplicate matching) |
| `email` | `Email` | Indexed, Lowercase normalized | Contact email address (used for duplicate matching & outreach) |
| `howTheyFoundUs` | `Text` | Optional | Attribution / marketing source |
| `initialContactDate` | `Date` | Optional | Date of prospective patient's first inquiry |
| `nurtureStatus` | `Select` | `W1_DAY1`, `W1_DAY3`, `W1_DAY7`, `W1_DAY14`, `SIGNED_UP`, `OPTED_OUT`, `NON_RESPONSIVE` | Current position in the DPC outreach funnel |
| `dateAdded` | `Date` | Defaults to creation date | Date recorded in CRM |
| `lastEmailSentAt` | `DateTime` | Nullable | Timestamp of last automated or manual email dispatch |
| `inquiryType` | `Text` | Optional | Specific health plan / membership inquiry |
| `successfulContact` | `Boolean` | Default: `false` | Whether two-way communication was achieved |
| `smTeamMember` | `Text` | Optional | Assigned clinic team member / patient coordinator |
| `notes` | `RichText` | Optional | Comprehensive internal clinical / intake notes |
| `extraData` | `JSON` | Default: `{}` | Unmapped fields preserved from spreadsheet imports |
| `createdAt` | `DateTime` | Auto-set | Entity creation timestamp |
| `updatedAt` | `DateTime` | Auto-updated | Entity last modification timestamp |

---

### 3.2 Custom Object: `ClientSMTPConfig`

| Field Name | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | Primary Key | Configuration ID |
| `workspaceId` | `UUID` | ForeignKey -> Workspace | Associated Twenty workspace |
| `clinicName` | `Text` | Default: `Smartypants Medicine` | Sender name shown in email client header |
| `fromAddress` | `Email` | Required | Sender email address (e.g. `care@smartypantsmedicine.com`) |
| `host` | `Text` | Required | SMTP Host (`smtp.gmail.com`, `smtp.office365.com`, etc.) |
| `port` | `Number` | Default: `587` | SMTP port (465 for SSL, 587 for TLS) |
| `username` | `Text` | Required | SMTP authentication username |
| `passwordEncrypted` | `EncryptedText` | Stored using AES-256-GCM | Encrypted app password / credentials |
| `useSsl` | `Boolean` | Default: `true` | Enforces encrypted SMTP delivery |
| `isActive` | `Boolean` | Default: `true` | Active status switch |

---

### 3.3 Supporting Entities

1. **`EmailSendLog`**:
   - Fields: `id`, `leadId`, `leadRefId`, `reminderType` (`W1-Day1`, `W1-Day3`, etc.), `sentAt`, `status` (`SUCCESS` / `FAILED`), `errorMessage`, `messageId`.
   - Constraints: Unique index on `[leadId, reminderType, status='SUCCESS']` to prevent duplicate drip sends.
2. **`AutomationSchedule`**:
   - Fields: `jobKey` (`drip_email`, `metrics_snapshot`), `runAtTime` (e.g. `09:00:00`), `timeZone` (`America/New_York`, etc.), `lastRunAt`.
3. **`LeadMetricsSnapshot`**:
   - Fields: `snapshotDate` (Unique), `totalLeads`, `communityLeads`, `employerLeads`, `signedUpLeads`, `createdAt`.
4. **`LeadActivity` (Relational Timeline)**:
   - Fields: `leadId`, `type` (`SYSTEM`, `EMAIL`, `NOTE`, `STATUS_CHANGE`, `IMPORT`), `title`, `description`, `metadata`, `createdAt`.

---

## 4. Core Subsystem Architectures

### 4.1 Monotonic Sequence Generator (`LeadSequenceService`)

To maintain the exact `L001`, `L002`... format from `Leads_CRM-main`:
```typescript
@Injectable()
export class LeadSequenceService {
  constructor(@InjectRepository(LeadSequenceEntity) private seqRepo: Repository<LeadSequenceEntity>) {}

  async getNextRefId(workspaceId: string): Promise<string> {
    return await this.seqRepo.manager.transaction('SERIALIZABLE', async (tx) => {
      let seq = await tx.findOne(LeadSequenceEntity, {
        where: { workspaceId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!seq) {
        seq = tx.create(LeadSequenceEntity, { workspaceId, lastNumber: 0 });
      }
      seq.lastNumber += 1;
      await tx.save(seq);
      return `L${String(seq.lastNumber).padStart(3, '0')}`;
    });
  }
}
```

---

### 4.2 Intelligent CSV / Excel Import Engine (`LeadImportService`)

The import engine replicates all logic from `email_outreach/views/imports.py`:
1. **Header Normalization & Fuzzy Mapping**:
   - `Lead ID`, `ID`, `Lead #` -> `lead_ref_id`
   - `First Name`, `First`, `Patient Name` -> `first_name`
   - `Last Name`, `Last` -> `last_name`
   - `Phone`, `Mobile`, `Cell` -> `phone` (cleans non-digits, formats `(XXX) XXX-XXXX`)
   - `Email`, `E-mail` -> `email` (lowercased & trimmed)
   - `Nurture Stage`, `Status` -> `nurture_status`
2. **Dry-Run Inspection Mode (`inspect_only: true`)**:
   - Analyzes headers, identifies mapped vs unmapped columns.
   - Identifies duplicate entries against existing DB records (by email or phone).
   - Generates summary preview (Total rows, Valid rows, Duplicates, Extra columns to be stored in `extraData`).
3. **Commit Ingestion Mode (`inspect_only: false`)**:
   - Inserts new leads in batch.
   - Creates `LeadActivity` records: `"Lead created via CSV import"`.
   - Triggers asynchronous BigQuery streaming sync for imported records.

---

### 4.3 Automated DPC Drip Email Engine

Runs on **Twenty Worker** via **BullMQ**:

```mermaid
flowchart TD
    A[Cron Trigger: Daily at Configured Timezone/Time] --> B[AutomationSchedule.atomicClaim]
    B --> C{Claim Acquired?}
    C -->|No| D[Skip Execution - Already Handled]
    C -->|Yes| E[Query Eligible Leads]
    E --> F[Filter: nurture_status in W1-Day1..W1-Day14]
    F --> G[Check Deduplication in EmailSendLog]
    G --> H[Load Practice SMTP Config from Vault]
    H --> I[Compile DPC Template with Tokens]
    I --> J[Dispatch SMTP over TLS/SSL]
    J --> K[Record EmailSendLog & LeadActivity]
    K --> L[Update lead.lastEmailSentAt & Transition Stage if applicable]
```

#### DPC Email Templates Built-In:
* **`W1-Day1`**: *Welcome to Smartypants Medicine* (Explaining Direct Primary Care membership model).
* **`W1-Day3`**: *How DPC saves you time and money* (Free generic pharmacy, wholesale labs).
* **`W1-Day7`**: *Ready to enroll? Here's how it works* (3-step enrollment guide).
* **`W1-Day14`**: *Last note from Smartypants Medicine* (Polite closure & invitation to 15-min consultation).

---

### 4.4 Google Cloud BigQuery Real-Time Streaming Integration

Whenever a lead is created or updated in Twenty:
1. **NestJS Event Listener** (`@OnEvent('lead.created')`, `@OnEvent('lead.updated')`) intercepts the mutation.
2. Emits payload to BullMQ `bigquery-sync-queue`.
3. Worker invokes `BigQueryStreamService`:
   - Streams row to BigQuery table: `spry-optics-429007-h5.leads_generation_test.crm_leads`.
   - Uses `insertId = "lead_" + lead.leadRefId` for automated BigQuery streaming deduplication.
   - Preserves all fields + formats `extra_data` into string format.

---

## 5. UI/UX Design System Integration

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│ 🏥 Smartypants Medicine Leads CRM                              [🔍 Quick Search / Cmd+K] ⚙ │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│  [📊 142 Total Leads]  [👥 88 Community]  [🏢 54 Employer]  [🎉 31 Signed Up (21.8%)]       │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│  View: [ 📋 Kanban Pipeline ]  [ 📄 Table Grid ]               [+ New Lead] [📥 Import CSV]│
├─────────────────┬─────────────────┬─────────────────┬─────────────────┬─────────────────────┤
│ Day 1: Welcome  │ Day 3: Savings  │ Day 7: Enroll   │ Day 14: Last    │ Signed Up 🏆        │
│ (24)            │ (18)            │ (12)            │ (8)             │ (31)                │
├─────────────────┼─────────────────┼─────────────────┼─────────────────┼─────────────────────┤
│ ┌─────────────┐ │ ┌─────────────┐ │ ┌─────────────┐ │ ┌─────────────┐ │ ┌─────────────────┐ │
│ │ Jane Doe    │ │ │ John Smith  │ │ │ Sarah Connor│ │ │ Alex Vance  │ │ │ Michael Scott   │ │
│ │ #L042       │ │ │ #L039       │ │ │ #L031       │ │ │ #L018       │ │ │ #L004           │ │
│ │ 📧 Community│ │ │ 🏢 Employer │ │ │ 📧 Community│ │ │ 📧 Community│ │ │ 🏢 Employer     │ │
│ │ 2h ago      │ │ │ 1d ago      │ │ │ 3d ago      │ │ │ 6d ago      │ │ │ Enrolled: 2w ago│ │
│ └─────────────┘ │ └─────────────┘ │ └─────────────┘ │ └─────────────┘ │ └─────────────────┘ │
└─────────────────┴─────────────────┴─────────────────┴─────────────────┴─────────────────────┘
```

### Key UI Features:
1. **Top KPI Trend Bar**: Real-time counts with Day-over-Day delta indicators (+3.2% vs yesterday).
2. **Dual-View Funnel**:
   - **Kanban Board**: Drag-and-drop cards between `W1-Day1` $\rightarrow$ `W1-Day3` $\rightarrow$ `W1-Day7` $\rightarrow$ `W1-Day14` $\rightarrow$ `SIGNED_UP` / `OPTED_OUT`.
   - **Data Table Grid**: Rich multi-column sorting, search filters, bulk actions, column visibility toggle.
3. **Lead Detail Flyout Drawer**:
   - Header with quick stage selector & contact buttons (Send Drip, Compose Email, Call).
   - Core Info form + Dynamic Extra Fields accordion.
   - Interactive Activity Feed (Chronological events with system icons, timestamps, author).
4. **Theme & Branding Customizer**:
   - Support for practice brand colors (Navy Blue, Berry Rose `#e61952`, Royal Indigo `#4f46e5`, Emerald `#059669`, etc.) and custom hex codes.
5. **CSV/Excel Smart Importer Modal**:
   - Drag-and-drop file upload.
   - Interactive column mapper with preview.
   - Duplicate warning badges and dry-run report before committing.

---

## 6. Implementation Strategy & Phased MVP Plan

### Phase 1: Foundational Workspace & Schema Definition
- [x] Spin up Twenty CRM Docker stack (Server, Worker, Postgres, Redis).
- [ ] Define `DPCLead`, `ClientSMTPConfig`, `EmailSendLog`, `AutomationSchedule`, `LeadMetricsSnapshot` objects in Twenty metadata.
- [ ] Implement `LeadSequenceService` for monotonic `L001...` ID generation.

### Phase 2: Domain Services & Automation Backend
- [ ] Port `BigQueryCRMService` into a NestJS integration module with async worker sync.
- [ ] Port `SecureEmailService` and DPC templates into Twenty BullMQ drip queue.
- [ ] Implement CSV/XLSX smart importer with dry-run inspection and column auto-mapping.
- [ ] Implement AES-256 credential storage for clinic SMTP passwords.

### Phase 3: Frontend Customization & DPC Lead Workspace Views
- [ ] Configure DPC Lead Kanban pipeline and Table views in Twenty's UI.
- [ ] Build the DPC KPI metrics widget with day-over-day trends.
- [ ] Build the interactive Lead Activity timeline & custom action buttons.
- [ ] Add the Practice SMTP settings & schedule management drawer.
- [ ] Apply the Smartypants / DPC dynamic branding theme.

### Phase 4: Verification, Data Migration & Launch
- [ ] Migrate existing leads from `Leads_CRM-main/db.sqlite3` into the Twenty PostgreSQL instance.
- [ ] Execute end-to-end testing: Lead creation -> BigQuery stream -> Drip email dispatch -> Timeline logging.
- [ ] Package automated Docker Compose and setup scripts.

---

## 7. Migration Script Blueprint (`sqlite_to_twenty.py`)

A migration script will read existing records from the SQLite database and seed them into Twenty CRM via its GraphQL API:

```python
import sqlite3
import requests

GRAPHQL_URL = "http://localhost:3000/graphql"
HEADERS = {"Authorization": "Bearer YOUR_TWENTY_API_TOKEN"}

def migrate():
    conn = sqlite3.connect("../Leads_CRM-main/db.sqlite3")
    cursor = conn.cursor()
    cursor.execute("SELECT lead_ref_id, first_name, last_name, email, phone, nurture_status, source_tab FROM email_outreach_lead")
    
    mutation = """
    mutation CreateLead($data: DPCLeadCreateInput!) {
      createDPCLead(data: $data) {
        id
        leadRefId
        firstName
      }
    }
    """
    for row in cursor.fetchall():
        variables = {
            "data": {
                "leadRefId": row[0],
                "firstName": row[1],
                "lastName": row[2],
                "email": row[3],
                "phone": row[4],
                "nurtureStatus": row[5],
                "sourceTab": row[6]
            }
        }
        resp = requests.post(GRAPHQL_URL, json={"query": mutation, "variables": variables}, headers=HEADERS)
        print(f"Migrated {row[0]}: {resp.status_code}")

if __name__ == "__main__":
    migrate()
```

---

## 8. Summary of Benefits of the Custom Twenty Build

1. **Enterprise Scalability**: Powered by NestJS, TypeORM, PostgreSQL 16, and BullMQ instead of a single synchronous Python process.
2. **True Dynamic Metadata**: Add custom fields, tags, and relations on the fly without Django schema migrations.
3. **Real-time UX**: Instant GraphQL subscriptions and updates across team members.
4. **Preserved Clinical Domain Value**: Zero loss of DPC email copy, nurture schedules, BigQuery analytics streaming, or spreadsheet mapping intelligence.
5. **Modern Extensibility**: Easily connect future channels (SMS via Twilio, EHR integrations via webhooks, automated call logging).
