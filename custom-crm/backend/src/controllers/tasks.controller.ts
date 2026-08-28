import { Request, Response } from 'express';
import { dbAll, dbGet, dbRun } from '../db/database';
import { TaskItem, LeadActivity } from '../types';

export class TasksController {
  static async getAll(req: Request, res: Response) {
    try {
      const { status, priority, lead_id, search } = req.query;
      let query = 'SELECT * FROM tasks WHERE 1=1';
      const params: any[] = [];

      if (status) {
        query += ' AND status = ?';
        params.push(status);
      }
      if (priority) {
        query += ' AND priority = ?';
        params.push(priority);
      }
      if (lead_id) {
        query += ' AND (lead_id = ? OR lead_ref_id = ?)';
        params.push(lead_id, lead_id);
      }
      if (search) {
        const s = `%${search}%`;
        query += ' AND (title LIKE ? OR description LIKE ? OR lead_name LIKE ?)';
        params.push(s, s, s);
      }

      query += ' ORDER BY CASE priority WHEN "URGENT" THEN 1 WHEN "HIGH" THEN 2 WHEN "MEDIUM" THEN 3 ELSE 4 END, due_date ASC, created_at DESC';

      const tasks = await dbAll<TaskItem>(query, params);
      res.json(tasks);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to fetch tasks' });
    }
  }

  static async create(req: Request, res: Response) {
    try {
      const data = req.body;
      if (!data.title) {
        return res.status(400).json({ error: 'Task title is required' });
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
        `INSERT INTO tasks (
          title, description, due_date, priority, status, lead_id, lead_ref_id, lead_name, assigned_to, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.title,
          data.description || '',
          data.due_date || null,
          data.priority || 'MEDIUM',
          data.status || 'TODO',
          data.lead_id || null,
          leadRefId || null,
          leadName || null,
          data.assigned_to || 'Care Team',
          now,
          now,
        ]
      );

      // Log activity to lead if linked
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
            type: 'task',
            text: `Task created: ${data.title}`,
            desc: `Priority: ${data.priority || 'MEDIUM'} | Due: ${data.due_date || 'None'}`,
            date: dateDisplay,
          });
          await dbRun('UPDATE leads SET activities_json = ?, updated_at = ? WHERE id = ?', [JSON.stringify(activities), now, lead.id]);
        }
      }

      const created = await dbGet<TaskItem>('SELECT * FROM tasks WHERE id = ?', [resDb.lastID]);
      res.status(201).json(created);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to create task' });
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const id = req.params.id;
      const existing = await dbGet<TaskItem>('SELECT * FROM tasks WHERE id = ?', [id]);
      if (!existing) {
        return res.status(404).json({ error: 'Task not found' });
      }

      const data = req.body;
      const now = new Date().toISOString();

      await dbRun(
        `UPDATE tasks SET
          title = COALESCE(?, title),
          description = COALESCE(?, description),
          due_date = COALESCE(?, due_date),
          priority = COALESCE(?, priority),
          status = COALESCE(?, status),
          assigned_to = COALESCE(?, assigned_to),
          updated_at = ?
        WHERE id = ?`,
        [
          data.title !== undefined ? data.title : existing.title,
          data.description !== undefined ? data.description : existing.description,
          data.due_date !== undefined ? data.due_date : existing.due_date,
          data.priority !== undefined ? data.priority : existing.priority,
          data.status !== undefined ? data.status : existing.status,
          data.assigned_to !== undefined ? data.assigned_to : existing.assigned_to,
          now,
          id,
        ]
      );

      const updated = await dbGet<TaskItem>('SELECT * FROM tasks WHERE id = ?', [id]);
      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to update task' });
    }
  }

  static async delete(req: Request, res: Response) {
    try {
      const id = req.params.id;
      await dbRun('DELETE FROM tasks WHERE id = ?', [id]);
      res.json({ success: true, message: 'Task deleted successfully' });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to delete task' });
    }
  }
}
