import express from 'express';
import { ceoAgent } from '../agents/ceoAgent.js';
import { orchestrator } from '../agents/orchestrator.js';
import { getPublicSettings } from '../config/env.js';
import { db } from '../db/database.js';
import { rateLimiter } from '../gemini/client.js';

const router = express.Router();

router.get('/state', async (_req, res, next) => {
  try {
    const [metrics, latestCampaign, campaigns, logs] = await Promise.all([
      db.getDashboardMetrics(),
      db.getLatestCampaign(),
      db.listCampaigns(),
      db.listAgentLogs(80),
    ]);

    res.json({
      agents: orchestrator.getAgentsSnapshot(),
      metrics,
      latestCampaign,
      campaigns,
      logs,
      rateLimiter: rateLimiter.getTelemetry(),
      settings: getPublicSettings(),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/logs', async (req, res, next) => {
  try {
    const limit = Number.parseInt(String(req.query.limit || '80'), 10) || 80;
    const logs = await db.listAgentLogs(limit);
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

router.get('/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(
    `event: init\ndata: ${JSON.stringify({
      agents: orchestrator.getAgentsSnapshot(),
      rateLimiter: rateLimiter.getTelemetry(),
    })}\n\n`,
  );

  orchestrator.addSseClient(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 25_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    orchestrator.removeSseClient(res);
  });
});

router.post('/campaign', async (req, res, next) => {
  try {
    const { area, niche, autoScout = true } = req.body || {};
    if (!area || !niche) {
      return res.status(400).json({ error: 'Both area and niche are required.' });
    }
    const result = await ceoAgent.launchCampaign({ area, niche, autoScout });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
