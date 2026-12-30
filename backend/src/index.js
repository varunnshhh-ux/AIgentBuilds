import cors from 'cors';
import express from 'express';
import { getConfig, getPublicSettings } from './config/env.js';
import { rateLimiter } from './gemini/client.js';
import agencyRoutes from './routes/agencyRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import leadRoutes from './routes/leadRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import webhookRoutes from './routes/webhookRoutes.js';
import websiteRoutes from './routes/websiteRoutes.js';

const app = express();
const cfg = getConfig();

app.use(
  cors({
    origin: [cfg.frontendOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  }),
);
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'ai-web-agency-backend',
    settings: getPublicSettings(),
    rateLimiter: rateLimiter.getTelemetry(),
  });
});

app.use('/api/agency', agencyRoutes);
app.use('/api/leads', leadRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/websites', websiteRoutes);
app.use('/api/webhook', webhookRoutes);
app.use('/api/settings', settingsRoutes);

app.use((err, _req, res, _next) => {
  const status = Number(err?.status || err?.statusCode || 500);
  const message = err?.message || 'Internal server error';
  res.status(status >= 400 && status < 600 ? status : 500).json({
    error: message,
    code: err?.code || 'INTERNAL_ERROR',
  });
});

app.listen(cfg.port, () => {
  console.log(`AI Agency Backend running at http://localhost:${cfg.port}`);
  console.log(
    `Gemini Model: ${cfg.geminiModel} | Max RPM: ${cfg.maxRpm} | Key Configured: ${Boolean(cfg.geminiApiKey)}`,
  );
});
