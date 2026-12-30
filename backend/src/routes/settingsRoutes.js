import express from 'express';
import { orchestrator } from '../agents/orchestrator.js';
import { getPublicSettings, updateEnvSettings } from '../config/env.js';
import { rateLimiter, refreshGeminiClient } from '../gemini/client.js';

const router = express.Router();

router.get('/', (_req, res) => {
  res.json({
    settings: getPublicSettings(),
    rateLimiter: rateLimiter.getTelemetry(),
  });
});

router.post('/', async (req, res, next) => {
  try {
    const updated = updateEnvSettings(req.body || {});
    refreshGeminiClient();

    await orchestrator.log(
      'manager',
      'system',
      'Updated agency configuration (.env)',
      `Model: ${updated.geminiModel} | Max RPM: ${updated.maxRpm} | Gemini Key: ${updated.hasGeminiKey ? 'Configured' : 'Not set'} | Places Key: ${updated.hasPlacesKey ? 'Configured' : 'Free OSM/Web'} | Netlify: ${updated.hasNetlifyToken ? 'Configured' : 'Not set'} | Public URL: ${updated.publicBaseUrl}`,
      { mode: updated.hasGeminiKey ? 'live' : 'demo' },
    );

    orchestrator.broadcast('rate_limiter', rateLimiter.getTelemetry());

    res.json({
      settings: updated,
      rateLimiter: rateLimiter.getTelemetry(),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
