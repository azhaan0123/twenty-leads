import { Request, Response } from 'express';
import { BigQueryService, BQ_DEFAULT_TABLE } from '../services/bigquery.service';

export class BigQueryController {
  static async getStatus(req: Request, res: Response) {
    res.json({
      configured: true,
      table_id: BQ_DEFAULT_TABLE,
      sync_mode: 'Real-time Streaming + Batch deduplicated on (lead_ref_id)',
    });
  }

  static async syncAll(req: Request, res: Response) {
    try {
      const result = await BigQueryService.syncAllLeads();
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'BigQuery synchronization failed' });
    }
  }
}
