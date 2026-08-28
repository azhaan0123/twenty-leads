import * as XLSX from 'xlsx';
import { dbAll, dbRun } from '../db/database';
import { SequenceService } from './sequence.service';
import { LeadActivity, NurtureStatus, SourceTab } from '../types';

export interface ColumnMapping {
  field: string;
  sourceHeader: string;
  isCustom?: boolean;
}

export interface IngestionPreviewRow {
  rowNumber: number;
  leadRefId?: string;
  firstName: string;
  lastName?: string;
  email?: string;
  phone?: string;
  city?: string;
  sex?: string;
  sourceTab: SourceTab;
  nurtureStatus: NurtureStatus;
  howTheyFoundUs?: string;
  notes?: string;
  extraData: Record<string, any>;
  isDuplicate?: boolean;
  duplicateReason?: string;
  validationErrors?: string[];
}

export interface ImportInspectionResult {
  fileName: string;
  totalRows: number;
  validRows: number;
  duplicateRows: number;
  invalidRows: number;
  detectedHeaders: string[];
  mappedFields: Record<string, string>;
  unmappedHeaders: string[];
  previewRows: IngestionPreviewRow[];
}

const FIELD_SYNONYMS: Record<string, string[]> = {
  first_name: ['first name', 'first', 'patient name', 'name', 'fname', 'first_name', 'client name'],
  last_name: ['last name', 'last', 'lname', 'last_name', 'surname'],
  email: ['email', 'e-mail', 'mail', 'email address', 'primary email'],
  phone: ['phone', 'mobile', 'cell', 'telephone', 'phone number', 'contact number', 'phone #'],
  city: ['city', 'town', 'location', 'municipality'],
  sex: ['sex', 'gender'],
  source_tab: ['source', 'category', 'tab', 'source_tab', 'type', 'source tab', 'group'],
  how_they_found_us: ['how they found us', 'found us', 'referral source', 'how found', 'referral'],
  nurture_status: ['nurture status', 'status', 'stage', 'nurture stage', 'funnel stage'],
  lead_ref_id: ['lead id', 'lead ref id', 'id', 'ref id', 'lead #', 'reference id', 'lead_ref_id'],
  notes: ['notes', 'comments', 'comment', 'description', 'note'],
  initial_contact_date: ['initial contact date', 'contact date', 'inquiry date', 'date of contact'],
};

export class ImportService {
  /**
   * Automatically normalizes and guesses field mappings for table headers
   */
  static autoMapHeaders(headers: string[]): { mapped: Record<string, string>; unmapped: string[] } {
    const mapped: Record<string, string> = {};
    const unmapped: string[] = [];

    const usedHeaders = new Set<string>();

    for (const [field, synonyms] of Object.entries(FIELD_SYNONYMS)) {
      for (const h of headers) {
        if (usedHeaders.has(h)) continue;
        const cleanH = h.toLowerCase().trim().replace(/[_-\s]+/g, ' ');
        if (synonyms.includes(cleanH) || synonyms.some((s) => cleanH === s || cleanH.startsWith(s))) {
          mapped[field] = h;
          usedHeaders.add(h);
          break;
        }
      }
    }

    for (const h of headers) {
      if (!usedHeaders.has(h)) {
        unmapped.push(h);
      }
    }

    return { mapped, unmapped };
  }

  /**
   * Parses buffer from CSV or Excel file into standard array of raw objects
   */
  static parseFileBuffer(buffer: Buffer, fileName: string): { headers: string[]; rows: any[] } {
    const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    const rawRows = XLSX.utils.sheet_to_json<any>(worksheet, { defval: '', raw: false });

    if (rawRows.length === 0) {
      return { headers: [], rows: [] };
    }

    const headers = Object.keys(rawRows[0]);
    return { headers, rows: rawRows };
  }

  /**
   * Cleans and formats phone numbers to standard format (XXX) XXX-XXXX
   */
  static cleanPhone(rawPhone: any): string {
    if (!rawPhone) return '';
    const digits = String(rawPhone).replace(/\D/g, '');
    if (digits.length === 10) {
      return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
    }
    if (digits.length === 11 && digits.startsWith('1')) {
      return `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
    }
    return String(rawPhone).trim();
  }

  /**
   * Runs inspection and validation dry-run without writing to database
   */
  static async inspectSpreadsheet(
    buffer: Buffer,
    fileName: string,
    customMapping?: Record<string, string>
  ): Promise<ImportInspectionResult> {
    const { headers, rows } = this.parseFileBuffer(buffer, fileName);
    const { mapped, unmapped } = customMapping ? { mapped: customMapping, unmapped: [] } : this.autoMapHeaders(headers);

    // Fetch existing leads for duplicate checking
    const existingLeads = await dbAll<{ email?: string; phone?: string; lead_ref_id?: string; first_name: string }>(
      'SELECT email, phone, lead_ref_id, first_name FROM leads'
    );

    const existingEmails = new Set(existingLeads.map((l) => (l.email || '').toLowerCase().trim()).filter(Boolean));
    const existingPhones = new Set(existingLeads.map((l) => this.cleanPhone(l.phone)).filter(Boolean));

    const previewRows: IngestionPreviewRow[] = [];
    let validRows = 0;
    let duplicateRows = 0;
    let invalidRows = 0;

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const getVal = (field: string) => {
        const header = mapped[field];
        return header && r[header] !== undefined ? String(r[header]).trim() : '';
      };

      const rawFirstName = getVal('first_name');
      const rawLastName = getVal('last_name');
      const rawEmail = getVal('email').toLowerCase();
      const rawPhone = this.cleanPhone(getVal('phone'));
      const rawCity = getVal('city');
      const rawSex = getVal('sex');
      const rawSource = getVal('source_tab') || 'community';
      const rawStatus = (getVal('nurture_status') || 'W1-Day1') as NurtureStatus;
      const rawHow = getVal('how_they_found_us');
      const rawNotes = getVal('notes');
      const rawRefId = getVal('lead_ref_id');

      // Collect unmapped extra columns
      const extraData: Record<string, any> = {};
      for (const h of headers) {
        if (!Object.values(mapped).includes(h) && r[h] !== undefined && r[h] !== '') {
          extraData[h] = r[h];
        }
      }

      const errors: string[] = [];
      if (!rawFirstName) {
        errors.push('Missing First Name');
      }

      let isDuplicate = false;
      let duplicateReason = '';

      if (rawEmail && existingEmails.has(rawEmail)) {
        isDuplicate = true;
        duplicateReason = `Email ${rawEmail} already exists in CRM`;
      } else if (rawPhone && existingPhones.has(rawPhone)) {
        isDuplicate = true;
        duplicateReason = `Phone ${rawPhone} already exists in CRM`;
      }

      if (errors.length > 0) {
        invalidRows++;
      } else if (isDuplicate) {
        duplicateRows++;
      } else {
        validRows++;
      }

      previewRows.push({
        rowNumber: i + 1,
        leadRefId: rawRefId || undefined,
        firstName: rawFirstName,
        lastName: rawLastName,
        email: rawEmail,
        phone: rawPhone,
        city: rawCity,
        sex: rawSex,
        sourceTab: rawSource,
        nurtureStatus: rawStatus,
        howTheyFoundUs: rawHow,
        notes: rawNotes,
        extraData,
        isDuplicate,
        duplicateReason,
        validationErrors: errors,
      });
    }

    return {
      fileName,
      totalRows: rows.length,
      validRows,
      duplicateRows,
      invalidRows,
      detectedHeaders: headers,
      mappedFields: mapped,
      unmappedHeaders: unmapped,
      previewRows,
    };
  }

  /**
   * Commits the import to the database
   */
  static async commitImport(
    inspectionResult: ImportInspectionResult,
    options: { skipDuplicates?: boolean } = { skipDuplicates: true }
  ): Promise<{ insertedCount: number; skippedCount: number; leadRefIds: string[] }> {
    let insertedCount = 0;
    let skippedCount = 0;
    const leadRefIds: string[] = [];
    const now = new Date().toISOString();
    const todayDate = now.split('T')[0];

    for (const row of inspectionResult.previewRows) {
      if (row.validationErrors && row.validationErrors.length > 0) {
        skippedCount++;
        continue;
      }

      if (row.isDuplicate && options.skipDuplicates) {
        skippedCount++;
        continue;
      }

      const leadRefId = row.leadRefId ? SequenceService.formatRefId(row.leadRefId) : await SequenceService.getNextRefId();

      const initialActivity: LeadActivity[] = [
        {
          type: 'import',
          text: 'Lead imported via Spreadsheet',
          desc: `Imported from file "${inspectionResult.fileName}"`,
          date: new Date().toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
        },
      ];

      await dbRun(
        `INSERT INTO leads (
          lead_ref_id, source_tab, first_name, last_name, sex, city, phone, email,
          how_they_found_us, initial_contact_date, nurture_status, date_added,
          successful_contact, notes, activities_json, extra_data, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          leadRefId,
          row.sourceTab || 'community',
          row.firstName,
          row.lastName || '',
          row.sex || '',
          row.city || '',
          row.phone || '',
          row.email || '',
          row.howTheyFoundUs || '',
          todayDate,
          row.nurtureStatus || 'W1-Day1',
          todayDate,
          0,
          row.notes || '',
          JSON.stringify(initialActivity),
          JSON.stringify(row.extraData || {}),
          now,
          now,
        ]
      );

      insertedCount++;
      leadRefIds.push(leadRefId);
    }

    return { insertedCount, skippedCount, leadRefIds };
  }
}
