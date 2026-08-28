import { Router } from 'express';
import multer from 'multer';
import { LeadsController } from '../controllers/leads.controller';
import { ImportsController } from '../controllers/imports.controller';
import { SmtpController } from '../controllers/smtp.controller';
import { ScheduleController } from '../controllers/schedule.controller';
import { MetricsController } from '../controllers/metrics.controller';
import { BigQueryController } from '../controllers/bigquery.controller';
import { TasksController } from '../controllers/tasks.controller';
import { NotesController } from '../controllers/notes.controller';
import { DRIP_TEMPLATES } from '../services/drip.service';

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

// --- Leads Endpoints ---
router.get('/leads', LeadsController.getAll);
router.get('/leads/:id', LeadsController.getById);
router.post('/leads', LeadsController.create);
router.put('/leads/:id', LeadsController.update);
router.patch('/leads/:id', LeadsController.update);
router.delete('/leads/:id', LeadsController.delete);
router.post('/leads/:id/drip', LeadsController.sendDrip);
router.post('/leads/:id/activities', LeadsController.addActivity);

// --- Tasks Endpoints ---
router.get('/tasks', TasksController.getAll);
router.post('/tasks', TasksController.create);
router.put('/tasks/:id', TasksController.update);
router.delete('/tasks/:id', TasksController.delete);

// --- Notes Endpoints ---
router.get('/notes', NotesController.getAll);
router.post('/notes', NotesController.create);
router.put('/notes/:id', NotesController.update);
router.delete('/notes/:id', NotesController.delete);

// --- Drip Templates Endpoint ---
router.get('/drip-templates', (req, res) => {
  res.json(DRIP_TEMPLATES);
});

// --- Smart Spreadsheet Import Endpoints ---
router.post('/imports/inspect', upload.single('file'), ImportsController.inspect);
router.post('/imports/commit', ImportsController.commit);

// --- Clinic SMTP Configuration Endpoints ---
router.get('/smtp/config', SmtpController.getConfig);
router.post('/smtp/config', SmtpController.saveConfig);
router.post('/smtp/test', SmtpController.testConnection);

// --- Automation Schedule Endpoints ---
router.get('/schedule', ScheduleController.getSchedule);
router.post('/schedule', ScheduleController.updateSchedule);
router.post('/schedule/run-now', ScheduleController.runNow);

// --- KPI & Analytics Metrics ---
router.get('/metrics/kpi', MetricsController.getKPI);

// --- BigQuery Integration Endpoints ---
router.get('/bigquery/status', BigQueryController.getStatus);
router.post('/bigquery/sync-all', BigQueryController.syncAll);

// =========================================================================
// Backward Compatibility Aliases for Leads_CRM-main legacy paths
// =========================================================================
router.get('/internal/leads', LeadsController.getAll);
router.post('/internal/leads', LeadsController.create);
router.put('/internal/leads/:id', LeadsController.update);
router.delete('/internal/leads/:id', LeadsController.delete);
router.post('/internal/leads/:id/send-drip', LeadsController.sendDrip);

router.get('/internal/smtp/config', SmtpController.getConfig);
router.post('/internal/smtp/config', SmtpController.saveConfig);

router.get('/internal/schedule', ScheduleController.getSchedule);
router.post('/internal/schedule', ScheduleController.updateSchedule);
router.post('/internal/schedule/run-now', ScheduleController.runNow);

router.get('/internal/kpi', MetricsController.getKPI);
router.post('/internal/bigquery/sync', BigQueryController.syncAll);
router.post('/internal/leads/import', upload.single('file'), ImportsController.inspect);

export default router;
