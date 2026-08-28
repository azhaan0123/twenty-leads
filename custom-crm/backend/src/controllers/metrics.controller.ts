import { Request, Response } from 'express';
import { MetricsService } from '../services/metrics.service';

export class MetricsController {
  static async getKPI(req: Request, res: Response) {
    try {
      const metrics = await MetricsService.getKPIMetrics();
      res.json(metrics);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to fetch KPI metrics' });
    }
  }
}
