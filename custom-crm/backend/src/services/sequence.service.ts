import { dbGet, dbRun, dbAll } from '../db/database';

export class SequenceService {
  /**
   * Generates the next sequential monotonic Lead ID (e.g. L001, L002, L003...).
   * Strictly increases and never decrements or re-uses numbers.
   */
  static async getNextRefId(): Promise<string> {
    const seq = await dbGet<{ last_number: number }>('SELECT last_number FROM lead_sequences WHERE id = 1');
    let currentMax = seq?.last_number || 0;

    // Safety check against existing leads in DB to initialize accurately
    if (currentMax === 0) {
      const leads = await dbAll<{ lead_ref_id?: string; id: number }>('SELECT id, lead_ref_id FROM leads');
      for (const l of leads) {
        if (l.lead_ref_id && l.lead_ref_id.startsWith('L')) {
          const num = parseInt(l.lead_ref_id.substring(1), 10);
          if (!isNaN(num) && num > currentMax) {
            currentMax = num;
          }
        } else if (l.id > currentMax) {
          currentMax = l.id;
        }
      }
    }

    const nextNumber = currentMax + 1;
    await dbRun('UPDATE lead_sequences SET last_number = ? WHERE id = 1', [nextNumber]);
    return `L${String(nextNumber).padStart(3, '0')}`;
  }

  /**
   * Formats a raw number or string into L### format
   */
  static formatRefId(val: string | number): string {
    const str = String(val).trim();
    if (/^\d+$/.test(str)) {
      return `L${str.padStart(3, '0')}`;
    }
    if (/^L\d+$/i.test(str)) {
      const num = parseInt(str.substring(1), 10);
      return `L${String(num).padStart(3, '0')}`;
    }
    return str;
  }
}
