import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import apiRouter from './routes/api';
import { initDatabase } from './db/database';
import { SchedulerService } from './services/scheduler.service';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Healthcheck
app.get('/healthz', (req, res) => {
  res.json({
    status: 'ok',
    service: 'twenty-leads-crm-backend',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

// Mount API routes
app.use('/api', apiRouter);
app.use('/internal', apiRouter); // For legacy compatibility

async function bootstrap() {
  try {
    await initDatabase();
    SchedulerService.initScheduler();

    app.listen(PORT, () => {
      console.log(`====================================================`);
      console.log(`🚀 Twenty-Leads Custom CRM Backend running on port ${PORT}`);
      console.log(`📡 Healthcheck: http://localhost:${PORT}/healthz`);
      console.log(`🔌 API Base URL: http://localhost:${PORT}/api`);
      console.log(`====================================================`);
    });
  } catch (err) {
    console.error('Fatal initialization error:', err);
    process.exit(1);
  }
}

bootstrap();
