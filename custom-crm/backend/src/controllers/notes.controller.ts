import { Request, Response } from 'express';
import { dbAll, dbGet, dbRun } from '../db/database';
import { NoteItem, LeadActivity } from '../types';

export class NotesController {
  static async getAll(req: Request, res: Response) {
    try {
      const { lead_id, search } = req.query;
      let query = 'SELECT * FROM notes WHERE 1=1';
      const params: any[] = [];

      if (lead_id) {
        query += ' AND (lead_id = ? OR lead_ref_id = ?)';
        params.push(lead_id, lead_id);
      }
      if (search) {
        const s = `%${search}%`;
        query += ' AND (title LIKE ? OR body LIKE ? OR lead_name LIKE ?)';
        params.push(s, s, s);
      }

      query += ' ORDER BY is_pinned DESC, created_at DESC';

      const notes = await dbAll<any>(query, params);
      const parsed: NoteItem[] = notes.map((n) => ({
        ...n,
        is_pinned: Boolean(n.is_pinned),
      }));
      res.json(parsed);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to fetch notes' });
    }
  }

  static async create(req: Request, res: Response) {
    try {
      const data = req.body;
      if (!data.title || !data.body) {
        return res.status(400).json({ error: 'Note title and body are required' });
      }

      let leadName = data.lead_name || '';
      let leadRefId = data.lead_ref_id || '';
      if (data.lead_id && !leadName) {
        const lead = await dbGet<any>('SELECT * FROM leads WHERE id = ? OR lead_ref_id = ?', [data.lead_id, data.lead_id]);
        if (lead) {
          leadName = `${lead.first_name} ${lead.last_name || ''}`.trim();
          leadRefId = lead.lead_ref_id;
        }
      }

      const now = new Date().toISOString();
      const resDb = await dbRun(
        `INSERT INTO notes (
          title, body, lead_id, lead_ref_id, lead_name, author, is_pinned, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.title,
          data.body,
          data.lead_id || null,
          leadRefId || null,
          leadName || null,
          data.author || 'Dr. Miller (Primary Provider)',
          data.is_pinned ? 1 : 0,
          now,
          now,
        ]
      );

      // Log note to lead's activities
      if (data.lead_id) {
        const lead = await dbGet<any>('SELECT * FROM leads WHERE id = ? OR lead_ref_id = ?', [data.lead_id, data.lead_id]);
        if (lead) {
          let activities: LeadActivity[] = [];
          try {
            activities = typeof lead.activities_json === 'string' ? JSON.parse(lead.activities_json) : lead.activities_json || [];
          } catch (e) {
            activities = [];
          }
          const dateDisplay = new Date().toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
          activities.unshift({
            type: 'note',
            text: `Clinical Note: ${data.title}`,
            desc: data.body,
            date: dateDisplay,
          });
          await dbRun('UPDATE leads SET activities_json = ?, updated_at = ? WHERE id = ?', [JSON.stringify(activities), now, lead.id]);
        }
      }

      const created = await dbGet<any>('SELECT * FROM notes WHERE id = ?', [resDb.lastID]);
      res.status(201).json({ ...created, is_pinned: Boolean(created.is_pinned) });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to create note' });
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const id = req.params.id;
      const existing = await dbGet<any>('SELECT * FROM notes WHERE id = ?', [id]);
      if (!existing) {
        return res.status(404).json({ error: 'Note not found' });
      }

      const data = req.body;
      const now = new Date().toISOString();

      await dbRun(
        `UPDATE notes SET
          title = COALESCE(?, title),
          body = COALESCE(?, body),
          is_pinned = COALESCE(?, is_pinned),
          updated_at = ?
        WHERE id = ?`,
        [
          data.title !== undefined ? data.title : existing.title,
          data.body !== undefined ? data.body : existing.body,
          data.is_pinned !== undefined ? (data.is_pinned ? 1 : 0) : existing.is_pinned,
          now,
          id,
        ]
      );

      const updated = await dbGet<any>('SELECT * FROM notes WHERE id = ?', [id]);
      res.json({ ...updated, is_pinned: Boolean(updated.is_pinned) });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to update note' });
    }
  }

  static async delete(req: Request, res: Response) {
    try {
      const id = req.params.id;
      await dbRun('DELETE FROM notes WHERE id = ?', [id]);
      res.json({ success: true, message: 'Note deleted successfully' });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to delete note' });
    }
  }
}
