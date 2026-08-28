import cron from 'node-cron';
import { dbAll, dbGet, dbRun } from '../db/database';
import { AutomationSchedule, DPCLead } from '../types';
import { DripService } from './drip.service';
import { MetricsService } from './metrics.service';

export class SchedulerService {
  private static cronJob: cron.ScheduledTask | null = null;

  static initScheduler() {
    // Check every minute if any schedule is due
    this.cronJob = cron.schedule('* * * * *', async () => {
      await this.checkAndRunDueJobs();
    });
    console.log('Automated Drip and Metrics Scheduler initialized.');
  }

  static async checkAndRunDueJobs() {
    try {
      const schedule = await dbGet<AutomationSchedule>(
        'SELECT * FROM automation_schedules WHERE job_key = "drip_email"'
      );
      if (!schedule) return;

      const now = new Date();
      // Format current time in scheduled timezone
      const timeFormatter = new Intl.DateTimeFormat('en-US', {
        timeZone: schedule.time_zone || 'America/New_York',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });

      const todayStr = new Intl.DateTimeFormat('en-US', {
        timeZone: schedule.time_zone || 'America/New_York',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(now);

      const currentTime = timeFormatter.format(now);
      const scheduledTime = schedule.run_at_time || '09:00:00';

      // Compare hour and minute
      if (currentTime.slice(0, 5) === scheduledTime.slice(0, 5)) {
        const lastRun = schedule.last_run_at || '';
        if (!lastRun.startsWith(todayStr)) {
          console.log(`[Scheduler] Triggering scheduled drip automation for ${schedule.time_zone} at ${currentTime}`);
          await this.executeDripAutomation();
          await dbRun(
            'UPDATE automation_schedules SET last_run_at = ? WHERE job_key = "drip_email"',
            [new Date().toISOString()]
          );
        }
      }
    } catch (err) {
      console.error('[Scheduler] Error checking due jobs:', err);
    }
  }

  /**
   * Executes the daily drip sequence across all eligible leads
   */
  static async executeDripAutomation(): Promise<{ processedCount: number; sentCount: number; errors: string[] }> {
    const leads = await dbAll<DPCLead>(
      `SELECT * FROM leads
       WHERE nurture_status IN ('W1-Day1', 'W1-Day3', 'W1-Day7', 'W1-Day14')
         AND email IS NOT NULL AND email != ''`
    );

    let sentCount = 0;
    const errors: string[] = [];

    for (const lead of leads) {
      try {
        const res = await DripService.sendDripEmail(lead);
        if (res.success) {
          sentCount++;
        } else {
          errors.push(`Lead ${lead.lead_ref_id}: ${res.message}`);
        }
      } catch (err: any) {
        errors.push(`Lead ${lead.lead_ref_id}: ${err.message}`);
      }
    }

    // Also take a daily snapshot
    await MetricsService.recordDailySnapshot();

    return {
      processedCount: leads.length,
      sentCount,
      errors,
    };
  }
}
