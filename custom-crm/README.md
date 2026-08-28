# Twenty-Leads Custom CRM Workspace

A custom Direct Primary Care (DPC) & Healthcare Lead CRM combining the **foundational framework of Twenty CRM** with the **complete healthcare & DPC domain logic and feature set from Leads CRM**.

---

## 🚀 Quickstart

### Launch with One-Click
Double-click:
```cmd
start.bat
```
Or run in PowerShell:
```powershell
.\start.ps1
```

### Manual Launch
```bash
# 1. Start Backend API Server
cd backend
npm install
npm run dev

# 2. Start Frontend UI
cd ../frontend
npm install
npm run dev
```

- **Frontend Web UI**: [http://localhost:5173](http://localhost:5173)
- **Backend API Server**: [http://localhost:4000/api](http://localhost:4000/api)
- **Healthcheck**: [http://localhost:4000/healthz](http://localhost:4000/healthz)

---

## 🔑 Core Features & Capabilities

1. **Kanban Funnel & Dynamic Table Grid**:
   - Track leads through 7 clinical stages: `Day 1: Welcome`, `Day 3: Savings`, `Day 7: Enroll`, `Day 14: Last Note`, `Signed Up 🏆`, `Opted Out`, `Non Responsive`.
   - Confetti animation on patient enrollment!
2. **Monotonic Lead Reference Sequence (`L001...`)**:
   - Strictly increasing, non-reusable IDs with database locking.
3. **Smart CSV/Excel Spreadsheet Importer**:
   - Drag-and-drop file upload (`.csv`, `.xlsx`, `.xls`).
   - Fuzzy header auto-mapping.
   - Dry-run inspection preview (`inspect_only`) with duplicate detection against existing DB records.
   - Preserves unmapped columns in `extra_data`.
4. **Automated DPC Nurture Email Sequences**:
   - 4 built-in clinical nurture templates with dynamic token replacement (`{{firstName}}`).
   - Outbound dispatch via practice SMTP with TLS encryption.
5. **Real-time BigQuery Streaming Sync**:
   - Asynchronous streaming to `spry-optics-429007-h5.leads_generation_test.crm_leads` with `insertId` deduplication.
6. **Encrypted Practice SMTP Vault**:
   - AES-256 GCM authenticated encryption for practice app passwords.
7. **KPI Dashboard with Day-over-Day Trends**:
   - Real-time conversion percentages and delta calculations (+% vs yesterday).
8. **Command Palette (`Cmd+K` / `Ctrl+K`)**:
   - Global fuzzy search across leads, quick stage jumping, and action shortcuts.
9. **Dynamic Theme Customizer**:
   - Preset palettes (Smartypants Berry, Navy Blue, Royal Indigo, Emerald, Cyan, Amber, Violet) + live custom hex picker with instant CSS token injection.
