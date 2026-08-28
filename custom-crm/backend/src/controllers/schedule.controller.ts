import { Request, Response } from 'express';
import { dbGet, dbRun } from '../db/database';
import { AutomationSchedule } from '../types';
import { SchedulerService } from '../services/scheduler.service';

export class ScheduleController {
  static async getSchedule(req: Request, res: Response) {
    try {
      const schedule = await dbGet<AutomationSchedule>(
        'SELECT * FROM automation_schedules WHERE job_key = "drip_email"'
      );
      res.json(
        schedule || {
          job_key: 'drip_email',
          run_at_time: '09:00:00',
          time_zone: 'America/New_York',
        }
      );
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to fetch schedule' });
    }
  }

  static async updateSchedule(req: Request, res: Response) {
    try {
      const { run_at_time = '09:00:00', time_zone = 'America/New_York' } = req.body;
      await dbRun(
        `INSERT INTO automation_schedules (job_key, run_at_time, time_zone)
         VALUES ('drip_email', ?, ?)
         ON CONFLICT(job_key) DO UPDATE SET
           run_at_time = excluded.run_at_time,
           time_zone = excluded.time_zone`,
        [run_at_time, time_zone]
      );

      res.json({
        success: true,
        message: 'Automation schedule updated successfully.',
        schedule: { job_key: 'drip_email', run_at_time, time_zone },
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to update schedule' });
    }
  }

  static async runNow(req: Request, res: Response) {
    try {
      const result = await SchedulerService.executeDripAutomation();
      res.json({
        success: true,
        message: `Manual automation completed. Processed ${result.processedCount} leads, sent ${result.sentCount} emails.`,
        ...result,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Automation execution failed' });
    }
  }
}
