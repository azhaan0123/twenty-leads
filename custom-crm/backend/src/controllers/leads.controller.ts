import { Request, Response } from 'express';
import { dbAll, dbGet, dbRun } from '../db/database';
import { DPCLead, LeadActivity, NurtureStatus } from '../types';
import { SequenceService } from '../services/sequence.service';
import { DripService } from '../services/drip.service';
import { BigQueryService } from '../services/bigquery.service';

export class LeadsController {
  static async getAll(req: Request, res: Response) {
    try {
      const { search, status, source, sort_by = 'created_at', sort_dir = 'desc' } = req.query;

      let query = 'SELECT * FROM leads WHERE 1=1';
      const params: any[] = [];

      if (status) {
        query += ' AND nurture_status = ?';
        params.push(status);
      }

      if (source) {
        query += ' AND source_tab = ?';
        params.push(source);
      }

      if (search) {
        const searchTerm = `%${search}%`;
        query += ' AND (first_name LIKE ? OR last_name LIKE ? OR email LIKE ? OR phone LIKE ? OR lead_ref_id LIKE ? OR city LIKE ?)';
        params.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
      }

      const validSortCols = ['created_at', 'updated_at', 'lead_ref_id', 'first_name', 'last_name', 'nurture_status', 'date_added'];
      const col = validSortCols.includes(String(sort_by)) ? String(sort_by) : 'created_at';
      const dir = String(sort_dir).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

      query += ` ORDER BY ${col} ${dir}`;

      const rawLeads = await dbAll<any>(query, params);
      const leads: DPCLead[] = rawLeads.map((l) => ({
        ...l,
        successful_contact: Boolean(l.successful_contact),
        activities_json: typeof l.activities_json === 'string' ? JSON.parse(l.activities_json || '[]') : l.activities_json || [],
        extra_data: typeof l.extra_data === 'string' ? JSON.parse(l.extra_data || '{}') : l.extra_data || {},
      }));

      res.json(leads);
    } catch (err: any) {
      console.error('Error fetching leads:', err);
      res.status(500).json({ error: err.message || 'Failed to fetch leads' });
    }
  }

  static async getById(req: Request, res: Response) {
    try {
      const id = req.params.id;
      const rawLead = await dbGet<any>('SELECT * FROM leads WHERE id = ? OR lead_ref_id = ?', [id, id]);
      if (!rawLead) {
        return res.status(404).json({ error: 'Lead not found' });
      }

      const lead: DPCLead = {
        ...rawLead,
        successful_contact: Boolean(rawLead.successful_contact),
        activities_json: typeof rawLead.activities_json === 'string' ? JSON.parse(rawLead.activities_json || '[]') : rawLead.activities_json || [],
        extra_data: typeof rawLead.extra_data === 'string' ? JSON.parse(rawLead.extra_data || '{}') : rawLead.extra_data || {},
      };

      res.json(lead);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to fetch lead' });
    }
  }

  static async create(req: Request, res: Response) {
    try {
      const data = req.body;
      if (!data.first_name) {
        return res.status(400).json({ error: 'first_name is required' });
      }

      // Check duplicate by email or phone
      if (data.email) {
        const dupEmail = await dbGet('SELECT * FROM leads WHERE LOWER(TRIM(email)) = LOWER(TRIM(?))', [data.email]);
        if (dupEmail) {
          return res.status(400).json({
            error: `A lead with this email already exists: ${dupEmail.first_name} ${dupEmail.last_name || ''} (${dupEmail.lead_ref_id}).`,
          });
        }
      }

      if (data.phone) {
        const dupPhone = await dbGet('SELECT * FROM leads WHERE TRIM(phone) = TRIM(?)', [data.phone]);
        if (dupPhone) {
          return res.status(400).json({
            error: `A lead with this phone already exists: ${dupPhone.first_name} ${dupPhone.last_name || ''} (${dupPhone.lead_ref_id}).`,
          });
        }
      }

      const leadRefId = data.lead_ref_id ? SequenceService.formatRefId(data.lead_ref_id) : await SequenceService.getNextRefId();
      const now = new Date().toISOString();
      const todayDate = data.date_added || now.split('T')[0];

      const initialActivity: LeadActivity[] = [
        {
          type: 'system',
          text: 'Lead created',
          desc: data.source_tab === 'manual' || !data.source_tab ? 'Lead created manually by user' : `Lead created via ${data.source_tab}`,
          date: new Date().toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
        },
      ];

      const result = await dbRun(
        `INSERT INTO leads (
          lead_ref_id, source_tab, first_name, last_name, sex, city, phone, email,
          how_they_found_us, initial_contact_date, nurture_status, date_added,
          successful_contact, sm_team_member, notes, activities_json, extra_data, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          leadRefId,
          data.source_tab || 'community',
          data.first_name,
          data.last_name || '',
          data.sex || '',
          data.city || '',
          data.phone || '',
          data.email || '',
          data.how_they_found_us || '',
          data.initial_contact_date || todayDate,
          data.nurture_status || 'W1-Day1',
          todayDate,
          data.successful_contact ? 1 : 0,
          data.sm_team_member || '',
          data.notes || '',
          JSON.stringify(data.activities_json || initialActivity),
          JSON.stringify(data.extra_data || {}),
          now,
          now,
        ]
      );

      const createdLead = await dbGet<any>('SELECT * FROM leads WHERE id = ?', [result.lastID]);
      const parsed: DPCLead = {
        ...createdLead,
        successful_contact: Boolean(createdLead.successful_contact),
        activities_json: JSON.parse(createdLead.activities_json || '[]'),
        extra_data: JSON.parse(createdLead.extra_data || '{}'),
      };

      // Trigger async BigQuery sync
      BigQueryService.syncLead(parsed).catch(console.error);

      res.status(201).json(parsed);
    } catch (err: any) {
      console.error('Error creating lead:', err);
      res.status(500).json({ error: err.message || 'Failed to create lead' });
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const id = req.params.id;
      const existing = await dbGet<any>('SELECT * FROM leads WHERE id = ? OR lead_ref_id = ?', [id, id]);
      if (!existing) {
        return res.status(404).json({ error: 'Lead not found' });
      }

      const data = req.body;
      const now = new Date().toISOString();

      let activities: LeadActivity[] = [];
      try {
        activities = typeof existing.activities_json === 'string' ? JSON.parse(existing.activities_json) : existing.activities_json || [];
      } catch (e) {
        activities = [];
      }

      // Check if nurture status changed
      if (data.nurture_status && data.nurture_status !== existing.nurture_status) {
        const dateDisplay = new Date().toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
        activities.unshift({
          type: 'status_change',
          text: `Stage changed to ${data.nurture_status}`,
          desc: `Moved from ${existing.nurture_status} to ${data.nurture_status}`,
          date: dateDisplay,
          metadata: { oldStatus: existing.nurture_status, newStatus: data.nurture_status },
        });
      }

      if (data.activities_json && Array.isArray(data.activities_json)) {
        activities = data.activities_json;
      }

      await dbRun(
        `UPDATE leads SET
          source_tab = COALESCE(?, source_tab),
          first_name = COALESCE(?, first_name),
          last_name = COALESCE(?, last_name),
          sex = COALESCE(?, sex),
          city = COALESCE(?, city),
          phone = COALESCE(?, phone),
          email = COALESCE(?, email),
          how_they_found_us = COALESCE(?, how_they_found_us),
          initial_contact_date = COALESCE(?, initial_contact_date),
          nurture_status = COALESCE(?, nurture_status),
          successful_contact = COALESCE(?, successful_contact),
          sm_team_member = COALESCE(?, sm_team_member),
          notes = COALESCE(?, notes),
          activities_json = ?,
          extra_data = COALESCE(?, extra_data),
          updated_at = ?
        WHERE id = ?`,
        [
          data.source_tab !== undefined ? data.source_tab : existing.source_tab,
          data.first_name !== undefined ? data.first_name : existing.first_name,
          data.last_name !== undefined ? data.last_name : existing.last_name,
          data.sex !== undefined ? data.sex : existing.sex,
          data.city !== undefined ? data.city : existing.city,
          data.phone !== undefined ? data.phone : existing.phone,
          data.email !== undefined ? data.email : existing.email,
          data.how_they_found_us !== undefined ? data.how_they_found_us : existing.how_they_found_us,
          data.initial_contact_date !== undefined ? data.initial_contact_date : existing.initial_contact_date,
          data.nurture_status !== undefined ? data.nurture_status : existing.nurture_status,
          data.successful_contact !== undefined ? (data.successful_contact ? 1 : 0) : existing.successful_contact,
          data.sm_team_member !== undefined ? data.sm_team_member : existing.sm_team_member,
          data.notes !== undefined ? data.notes : existing.notes,
          JSON.stringify(activities),
          data.extra_data !== undefined ? JSON.stringify(data.extra_data) : existing.extra_data,
          now,
          existing.id,
        ]
      );

      const updated = await dbGet<any>('SELECT * FROM leads WHERE id = ?', [existing.id]);
      const parsed: DPCLead = {
        ...updated,
        successful_contact: Boolean(updated.successful_contact),
        activities_json: JSON.parse(updated.activities_json || '[]'),
        extra_data: JSON.parse(updated.extra_data || '{}'),
      };

      // Trigger async BigQuery sync
      BigQueryService.syncLead(parsed).catch(console.error);

      res.json(parsed);
    } catch (err: any) {
      console.error('Error updating lead:', err);
      res.status(500).json({ error: err.message || 'Failed to update lead' });
    }
  }

  static async delete(req: Request, res: Response) {
    try {
      const id = req.params.id;
      const result = await dbRun('DELETE FROM leads WHERE id = ? OR lead_ref_id = ?', [id, id]);
      if (result.changes === 0) {
        return res.status(404).json({ error: 'Lead not found' });
      }
      res.json({ success: true, message: 'Lead deleted successfully' });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to delete lead' });
    }
  }

  static async sendDrip(req: Request, res: Response) {
    try {
      const id = req.params.id;
      const lead = await dbGet<any>('SELECT * FROM leads WHERE id = ? OR lead_ref_id = ?', [id, id]);
      if (!lead) {
        return res.status(404).json({ error: 'Lead not found' });
      }

      const { template_key, custom_subject, custom_body } = req.body;
      const parsedLead: DPCLead = {
        ...lead,
        activities_json: JSON.parse(lead.activities_json || '[]'),
        extra_data: JSON.parse(lead.extra_data || '{}'),
      };

      const result = await DripService.sendDripEmail(parsedLead, template_key, custom_subject, custom_body);
      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (err: any) {
      console.error('Error sending drip:', err);
      res.status(500).json({ error: err.message || 'Failed to send drip email' });
    }
  }

  static async addActivity(req: Request, res: Response) {
    try {
      const id = req.params.id;
      const lead = await dbGet<any>('SELECT * FROM leads WHERE id = ? OR lead_ref_id = ?', [id, id]);
      if (!lead) {
        return res.status(404).json({ error: 'Lead not found' });
      }

      const { type = 'note', text, desc } = req.body;
      if (!text) {
        return res.status(400).json({ error: 'Activity text is required' });
      }

      let activities: LeadActivity[] = [];
      try {
        activities = typeof lead.activities_json === 'string' ? JSON.parse(lead.activities_json) : lead.activities_json || [];
      } catch (e) {
        activities = [];
      }

      const dateDisplay = new Date().toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      activities.unshift({
        type,
        text,
        desc: desc || '',
        date: dateDisplay,
      });

      const now = new Date().toISOString();
      await dbRun('UPDATE leads SET activities_json = ?, updated_at = ? WHERE id = ?', [
        JSON.stringify(activities),
        now,
        lead.id,
      ]);

      res.json({ success: true, activities });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to add activity' });
    }
  }
}
