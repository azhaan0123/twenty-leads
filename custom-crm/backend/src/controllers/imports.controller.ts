import { Request, Response } from 'express';
import { ImportService } from '../services/import.service';

export class ImportsController {
  static async inspect(req: Request, res: Response) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No spreadsheet file uploaded (CSV/XLSX)' });
      }

      let customMapping: Record<string, string> | undefined;
      if (req.body.mapping) {
        try {
          customMapping = typeof req.body.mapping === 'string' ? JSON.parse(req.body.mapping) : req.body.mapping;
        } catch (e) {}
      }

      const inspection = await ImportService.inspectSpreadsheet(
        req.file.buffer,
        req.file.originalname,
        customMapping
      );

      res.json(inspection);
    } catch (err: any) {
      console.error('Error inspecting spreadsheet:', err);
      res.status(500).json({ error: err.message || 'Failed to inspect spreadsheet' });
    }
  }

  static async commit(req: Request, res: Response) {
    try {
      const { inspection_result, skip_duplicates = true } = req.body;
      if (!inspection_result || !inspection_result.previewRows) {
        return res.status(400).json({ error: 'Valid inspection_result payload is required' });
      }

      const result = await ImportService.commitImport(inspection_result, {
        skipDuplicates: Boolean(skip_duplicates),
      });

      res.json({
        success: true,
        message: `Successfully imported ${result.insertedCount} leads (${result.skippedCount} skipped).`,
        ...result,
      });
    } catch (err: any) {
      console.error('Error committing import:', err);
      res.status(500).json({ error: err.message || 'Failed to commit import' });
    }
  }
}
