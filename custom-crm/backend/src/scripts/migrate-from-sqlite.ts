import sqlite3 from 'sqlite3';
import path from 'path';
import { dbRun, dbGet, initDatabase } from '../db/database';
import { SequenceService } from '../services/sequence.service';

const SOURCE_DB_PATH = path.resolve(__dirname, '../../../../Leads_CRM-main/db.sqlite3');

async function migrate() {
  console.log(`Starting migration from ${SOURCE_DB_PATH}...`);
  await initDatabase();

  const sourceDb = new sqlite3.Database(SOURCE_DB_PATH, sqlite3.OPEN_READONLY, (err) => {
    if (err) {
      console.error('Failed to open source database:', err);
      process.exit(1);
    }
  });

  sourceDb.all('SELECT * FROM email_outreach_lead', async (err, rows: any[]) => {
    if (err) {
      console.error('Error reading source leads:', err);
      return;
    }

    console.log(`Found ${rows.length} leads in source database.`);
    let migratedCount = 0;

    for (const r of rows) {
      try {
        const leadRefId = r.lead_ref_id ? SequenceService.formatRefId(r.lead_ref_id) : await SequenceService.getNextRefId();

        await dbRun(
          `INSERT OR IGNORE INTO leads (
            id, lead_ref_id, source_tab, first_name, last_name, sex, city, phone, email,
            how_they_found_us, initial_contact_date, nurture_status, date_added,
            last_email_sent_at, inquiry_type, successful_contact, sm_team_member, notes,
            activities_json, extra_data, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            r.id,
            leadRefId,
            r.source_tab || 'community',
            r.first_name,
            r.last_name || '',
            r.sex || '',
            r.city || '',
            r.phone || '',
            r.email || '',
            r.how_they_found_us || '',
            r.initial_contact_date || null,
            r.nurture_status || 'W1-Day1',
            r.date_added || null,
            r.last_email_sent_at || null,
            r.inquiry_type || '',
            r.successful_contact ? 1 : 0,
            r.sm_team_member || '',
            r.notes || '',
            r.activities_json || '[]',
            r.extra_data || '{}',
            r.created_at || new Date().toISOString(),
            r.updated_at || new Date().toISOString(),
          ]
        );
        migratedCount++;
      } catch (insertErr) {
        console.error(`Error migrating lead ${r.id}:`, insertErr);
      }
    }

    console.log(`Migration complete! Successfully imported ${migratedCount} leads.`);
    sourceDb.close();
  });
}

migrate();
