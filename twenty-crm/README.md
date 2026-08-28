# Twenty CRM Workspace (Self-Hosted)

Official Docker setup for [Twenty CRM](https://github.com/twentyhq/twenty) - An open-source, modern CRM.

---

## 🚀 Quick Start

### Start Twenty CRM
Run the startup script:
```cmd
start.bat
```
Or with Docker Compose directly:
```bash
docker compose up -d
```

### Stop Twenty CRM
```cmd
stop.bat
```
Or:
```bash
docker compose down
```

---

## 🌐 Accessing the Application

- **Web App / UI**: [http://localhost:3000](http://localhost:3000)
- **API Healthcheck**: [http://localhost:3000/healthz](http://localhost:3000/healthz)

---

## 📦 Services Included

1. **`server` (`twentycrm/twenty:latest`)**: Main backend API & web app running on port `3000`.
2. **`worker` (`twentycrm/twenty:latest`)**: Background task execution engine for workflows, triggers, and scheduled jobs.
3. **`db` (`postgres:16`)**: PostgreSQL database with persistent volume `db-data`.
4. **`redis` (`redis:latest`)**: In-memory cache and queue storage.

---

## ⚙️ Configuration & Secrets

Environment variables are stored in [`.env`](file:///.env):
- `SERVER_URL`: Base URL (default: `http://localhost:3000`)
- `ENCRYPTION_KEY`: Encryption secret for tenant credentials and data
- `PG_DATABASE_USER` / `PG_DATABASE_PASSWORD`: PostgreSQL database credentials
- `STORAGE_TYPE`: Storage driver (`local` or `s3`)

---

## 🔍 Viewing Logs

```bash
# View logs from all services
docker compose logs -f

# View only the server logs
docker compose logs -f server

# View only worker logs
docker compose logs -f worker
```
