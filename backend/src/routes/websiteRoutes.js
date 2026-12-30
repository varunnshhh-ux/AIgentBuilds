import express from 'express';
import { builderAgent } from '../agents/builderAgent.js';
import { closerAgent } from '../agents/closerAgent.js';
import { db } from '../db/database.js';
import { buildWebsiteZipBuffer, deployWebsiteToNetlify } from '../services/deployService.js';

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const websites = await db.listWebsites();
    res.json({ websites });
  } catch (err) {
    next(err);
  }
});

router.get('/lead/:leadId', async (req, res, next) => {
  try {
    const website = await db.getLatestWebsiteForLead(req.params.leadId);
    if (!website) return res.status(404).json({ error: 'No website generated for this lead yet.' });
    res.json({ website });
  } catch (err) {
    next(err);
  }
});

router.post('/teaser/:leadId', async (req, res, next) => {
  try {
    const { channel = 'simulator', sendPitch = true } = req.body || {};
    const { website, previewUrl } = await builderAgent.buildTeaserPreview({
      leadId: req.params.leadId,
    });

    let pitchResult = null;
    if (sendPitch) {
      pitchResult = await closerAgent.sendOpeningPitch({
        leadId: req.params.leadId,
        channel,
        previewUrl,
      });
    }

    res.json({ website, previewUrl, pitchResult });
  } catch (err) {
    next(err);
  }
});

router.post('/generate/:leadId', async (req, res, next) => {
  try {
    const website = await builderAgent.buildWebsiteFromChat({
      leadId: req.params.leadId,
    });
    res.json({ website });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/deploy', async (req, res, next) => {
  try {
    const result = await deployWebsiteToNetlify(req.params.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/:id/preview', async (req, res, next) => {
  try {
    const website = await db.getWebsite(req.params.id);
    if (!website) return res.status(404).send('Website preview not found');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(website.previewHtml);
  } catch (err) {
    next(err);
  }
});

router.get('/:id/download', async (req, res, next) => {
  try {
    const website = await db.getWebsite(req.params.id);
    if (!website) return res.status(404).json({ error: 'Website not found' });

    const buffer = await buildWebsiteZipBuffer(website);
    const slug = String(website.businessName || 'client-website')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${slug || 'client'}-website.zip"`);
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

export default router;
