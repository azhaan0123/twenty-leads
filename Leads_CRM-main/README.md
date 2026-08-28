# Direct Primary Care (DPC) Lead CRM & Outreach Service

Full-stack Direct Primary Care (DPC) Lead Management CRM and Automated Email Outreach platform built with **Django REST Framework** (Python 3.11) and **React** (Vite + Material UI), featuring real-time **Google Cloud BigQuery** streaming integration.

---

## 🏗️ Architecture & Project Structure

Follows standard textbook **Django two-layer project architecture**:

```
leads-generation/
├── config/                          # Top-level Django Project Package (django-admin startproject)
│   ├── settings.py                  # Project settings, middleware & secret management
│   ├── test_settings.py             # Isolated test settings (in-memory SQLite)
│   ├── urls.py                      # Root URL dispatcher (API + React SPA static serving)
│   └── wsgi.py                      # Production WSGI application entrypoint
│
├── email_outreach/                  # Django Domain Application Package (startapp email_outreach)
│   ├── models.py                    # Lead, ClientSMTPConfig, EmailSendLog models
│   ├── serializers.py               # DRF Serializers (LeadSerializer, ClientSMTPConfigSerializer)
│   ├── permissions.py               # IsInternalService token authentication & constant-time validation
│   ├── signals.py                   # Lead post_save signals for automatic BigQuery sync
│   ├── fields.py                    # EncryptedCharField using AES/Fernet encryption
│   ├── urls.py                      # Sub-routed REST API endpoints
│   │
│   ├── views/                       # Modularized View Package
│   │   ├── leads.py                 # Lead CRUD & Drip email sequence dispatch
│   │   ├── imports.py               # CSV/XLSX lead import pipeline with dry-run inspection
│   │   ├── bigquery.py              # Manual BigQuery sync API
│   │   ├── reminders.py             # SMTP configuration management
│   │   └── spa.py                   # Single-Page Application static asset handlers
│   │
│   ├── services/                    # Domain Integration Services
│   │   ├── bigquery.py              # BigQueryCRMService streaming integration
│   │   └── email.py                 # SecureEmailService SMTP delivery engine
│   │
│   ├── utils.py                     # Parsing helpers (parse_csv_date, parse_csv_bool)
│   ├── migrations/                  # Database schema migrations
│   └── tests/                       # Automated test suite (136 tests)
│
├── frontend/                        # React (Vite + Material UI) Frontend Application
│   ├── src/                         # React components, pages, modals, and API hooks
│   └── dist/                        # Production compiled HTML/JS/CSS static bundle
│
├── Dockerfile                       # Multi-stage Docker build for Google Cloud Run
├── manage.py                        # Django management CLI
├── requirements.txt                 # Python package dependencies
└── schema_reference.txt             # BigQuery & CSV schema reference documentation
```

---

## 🔑 Key Features

1. **Lead CRM & State Pipeline**: Track leads through nurture stages (`W1-Day1`, `W1-Day3`, `W1-Day7`, `W1-Day14`, `SIGNED_UP`, `OPTED_OUT`, `NON_RESPONSIVE`).
2. **CSV / XLSX Smart Importer**: Upload lead spreadsheets with header auto-mapping, dry-run inspection mode (`inspect_only`), custom column preservation (`extra_data`), and value normalization.
3. **Automated Drip Sequences**: Trigger personalized multi-step email nurture campaigns using clinic SMTP credentials.
4. **Real-time GCP BigQuery Streaming**: Django `post_save` signals stream lead creations and updates directly to BigQuery (`crm_leads` table) with deduplication.
5. **Interactive React UI**: Kanban board and list views with Lead Edit/Add modals, timeline activity tracking, and filter controls.

---

## ⚡ Quickstart & Local Setup

### 1. Virtual Environment & Dependencies

```bash
# Create and activate virtual environment
python3 -m venv venv
source venv/bin/activate

# Install backend dependencies
pip install -r requirements.txt
```

### 2. Run Database Migrations

```bash
python manage.py migrate
```

### 3. Build Frontend & Start Server

```bash
# Build React static assets
cd frontend && npm install && npm run build && cd ..

# Start Django development server
python manage.py runserver 8000
```

Access the application in your browser at `http://localhost:8000`.

---

## 🧪 Running Tests

Execute the comprehensive unit and integration test suite (136 tests):

```bash
# Run unit tests using fast in-memory SQLite test configuration
venv/bin/python manage.py test --settings=config.test_settings --verbosity=2
```

```bash
# Run tests against default settings
venv/bin/python manage.py test --verbosity=2
```

---

## 🔒 Environment Variables

| Variable | Description | Default / Example |
|---|---|---|
| `SECRET_KEY` | Django secret key | `os.environ.get(...)` |
| `DEBUG` | Enable debug mode | `False` (Production) / `True` (Dev) |
| `ALLOWED_HOSTS` | Allowed hostnames | `*` or `leads-crm-217485039898.us-central1.run.app` |
| `FIELD_ENCRYPTION_KEY` | AES Key for encrypted DB fields | Base64 Fernet key |
| `TOKEN_ENCRYPTION_KEY` | Key for token signing | Base64 Fernet key |
| `INTERNAL_SERVICE_TOKEN` | Secret token for `/api/` internal endpoints | Secret string |
| `GOOGLE_APPLICATION_CREDENTIALS` | Path to GCP Service Account JSON key | `/path/to/gcp-key.json` |

---

## ☁️ Cloud Run Deployment

Build the container image with Google Cloud Build and deploy to Cloud Run:

```bash
# 1. Build React frontend bundle
cd frontend && npm run build && cd ..

# 2. Build Docker container image
gcloud builds submit --tag gcr.io/spry-optics-429007-h5/leads-crm

# 3. Deploy to Cloud Run
gcloud run deploy leads-crm \
  --image gcr.io/spry-optics-429007-h5/leads-crm \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated
```
