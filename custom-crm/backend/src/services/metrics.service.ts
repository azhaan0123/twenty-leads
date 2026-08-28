import { dbAll, dbGet, dbRun } from '../db/database';
import { KPIMetrics, LeadMetricsSnapshot, NurtureStatus } from '../types';

export class MetricsService {
  /**
   * Computes live KPI metrics including real day-over-day changes
   */
  static async getKPIMetrics(): Promise<KPIMetrics> {
    const leads = await dbAll<any>('SELECT source_tab, nurture_status FROM leads');

    const totalLeads = leads.length;
    let communityLeads = 0;
    let employerLeads = 0;
    let signedUpLeads = 0;

    const stagesCount: Record<NurtureStatus, number> = {
      'W1-Day1': 0,
      'W1-Day3': 0,
      'W1-Day7': 0,
      'W1-Day14': 0,
      'SIGNED_UP': 0,
      'OPTED_OUT': 0,
      'NON_RESPONSIVE': 0,
    };

    for (const l of leads) {
      const src = (l.source_tab || '').toLowerCase();
      if (src === 'community') communityLeads++;
      else if (src === 'employer') employerLeads++;

      const st = l.nurture_status as NurtureStatus;
      if (st && stagesCount[st] !== undefined) {
        stagesCount[st]++;
      }
      if (st === 'SIGNED_UP') {
        signedUpLeads++;
      }
    }

    const conversionRate = totalLeads > 0 ? Math.round((signedUpLeads / totalLeads) * 1000) / 10 : 0;

    // Fetch previous day snapshot for Day-over-Day trends
    const todayStr = new Date().toISOString().split('T')[0];
    const prevSnapshot = await dbGet<LeadMetricsSnapshot>(
      'SELECT * FROM lead_metrics_snapshots WHERE snapshot_date < ? ORDER BY snapshot_date DESC LIMIT 1',
      [todayStr]
    );

    let totalLeadsDelta = 0;
    let totalLeadsPercent = 0;
    let communityDelta = 0;
    let employerDelta = 0;
    let signedUpDelta = 0;

    if (prevSnapshot) {
      totalLeadsDelta = totalLeads - prevSnapshot.total_leads;
      totalLeadsPercent = prevSnapshot.total_leads > 0
        ? Math.round(((totalLeads - prevSnapshot.total_leads) / prevSnapshot.total_leads) * 1000) / 10
        : 0;
      communityDelta = communityLeads - prevSnapshot.community_leads;
      employerDelta = employerLeads - prevSnapshot.employer_leads;
      signedUpDelta = signedUpLeads - prevSnapshot.signed_up_leads;
    }

    return {
      totalLeads,
      communityLeads,
      employerLeads,
      signedUpLeads,
      conversionRate,
      dayOverDay: {
        totalLeadsDelta,
        totalLeadsPercent,
        communityDelta,
        employerDelta,
        signedUpDelta,
      },
      stagesCount,
    };
  }

  /**
   * Records daily metrics snapshot
   */
  static async recordDailySnapshot(dateStr?: string): Promise<void> {
    const today = dateStr || new Date().toISOString().split('T')[0];
    const leads = await dbAll<any>('SELECT source_tab, nurture_status FROM leads');

    let total = leads.length;
    let comm = 0;
    let emp = 0;
    let signed = 0;

    for (const l of leads) {
      const src = (l.source_tab || '').toLowerCase();
      if (src === 'community') comm++;
      else if (src === 'employer') emp++;
      if (l.nurture_status === 'SIGNED_UP') signed++;
    }

    await dbRun(
      `INSERT OR REPLACE INTO lead_metrics_snapshots (snapshot_date, total_leads, community_leads, employer_leads, signed_up_leads, created_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))`,
      [today, total, comm, emp, signed]
    );
  }
}
