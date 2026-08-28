import sqlite3 from 'sqlite3';
import path from 'path';
import fs from 'fs';

const DB_PATH = process.env.DB_PATH || path.resolve(__dirname, '../../crm_data.sqlite3');

// Ensure directory exists
const dbDir = path.dirname(DB_PATH);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

export const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('Error connecting to SQLite database:', err);
  } else {
    console.log(`Connected to CRM database at ${DB_PATH}`);
  }
});

// Helper for promise-based query execution
export function dbRun(query: string, params: any[] = []): Promise<{ lastID: number; changes: number }> {
  return new Promise((resolve, reject) => {
    db.run(query, params, function (err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

export function dbGet<T = any>(query: string, params: any[] = []): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    db.get(query, params, (err, row) => {
      if (err) reject(err);
      else resolve(row as T);
    });
  });
}

export function dbAll<T = any>(query: string, params: any[] = []): Promise<T[]> {
  return new Promise((resolve, reject) => {
    db.all(query, params, (err, rows) => {
      if (err) reject(err);
      else resolve((rows || []) as T[]);
    });
  });
}

export async function initDatabase() {
  await dbRun(`
    CREATE TABLE IF NOT EXISTS lead_sequences (
      id INTEGER PRIMARY KEY,
      last_number INTEGER DEFAULT 0
    );
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_ref_id TEXT UNIQUE,
      source_tab TEXT DEFAULT 'community',
      first_name TEXT NOT NULL,
      last_name TEXT,
      sex TEXT,
      city TEXT,
      phone TEXT,
      email TEXT,
      how_they_found_us TEXT,
      initial_contact_date TEXT,
      nurture_status TEXT DEFAULT 'W1-Day1',
      date_added TEXT,
      last_email_sent_at TEXT,
      inquiry_type TEXT,
      successful_contact INTEGER DEFAULT 0,
      sm_team_member TEXT,
      notes TEXT,
      activities_json TEXT DEFAULT '[]',
      extra_data TEXT DEFAULT '{}',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS client_smtp_configs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id TEXT UNIQUE NOT NULL,
      clinic_name TEXT DEFAULT 'Smartypants Medicine',
      from_address TEXT NOT NULL,
      host TEXT NOT NULL,
      port INTEGER NOT NULL,
      username TEXT NOT NULL,
      password TEXT NOT NULL,
      use_ssl INTEGER DEFAULT 1,
      is_active INTEGER DEFAULT 1
    );
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS email_send_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id TEXT NOT NULL,
      patient_reference_id TEXT NOT NULL,
      reminder_type TEXT NOT NULL,
      interval_day INTEGER,
      target_event_date TEXT NOT NULL,
      sent_at TEXT DEFAULT (datetime('now')),
      status TEXT NOT NULL,
      error_message TEXT
    );
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS automation_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_key TEXT UNIQUE NOT NULL,
      run_at_time TEXT DEFAULT '09:00:00',
      time_zone TEXT DEFAULT 'America/New_York',
      last_run_at TEXT
    );
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS lead_metrics_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      snapshot_date TEXT UNIQUE NOT NULL,
      total_leads INTEGER DEFAULT 0,
      community_leads INTEGER DEFAULT 0,
      employer_leads INTEGER DEFAULT 0,
      signed_up_leads INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      due_date TEXT,
      priority TEXT DEFAULT 'MEDIUM',
      status TEXT DEFAULT 'TODO',
      lead_id INTEGER,
      lead_ref_id TEXT,
      lead_name TEXT,
      assigned_to TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      lead_id INTEGER,
      lead_ref_id TEXT,
      lead_name TEXT,
      author TEXT DEFAULT 'Care Coordinator',
      is_pinned INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );
  `);

  // Initialize Lead Sequence if empty
  const seq = await dbGet('SELECT * FROM lead_sequences WHERE id = 1');
  if (!seq) {
    await dbRun('INSERT INTO lead_sequences (id, last_number) VALUES (1, 0)');
  }

  // Initialize default automation schedules
  await dbRun(`
    INSERT OR IGNORE INTO automation_schedules (job_key, run_at_time, time_zone)
    VALUES ('drip_email', '09:00:00', 'America/New_York');
  `);

  await dbRun(`
    INSERT OR IGNORE INTO automation_schedules (job_key, run_at_time, time_zone)
    VALUES ('metrics_snapshot', '23:59:00', 'America/New_York');
  `);

  console.log('CRM Database initialized successfully.');
}
