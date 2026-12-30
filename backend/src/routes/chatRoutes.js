import express from 'express';
import { closerAgent } from '../agents/closerAgent.js';
import { db } from '../db/database.js';

const router = express.Router();

router.get('/:leadId', async (req, res, next) => {
  try {
    const lead = await db.getLead(req.params.leadId);
    if (!lead) return res.status(404).json({ error: 'Lead not found' });
    const messages = await db.listMessages(lead.id);
    res.json({ lead, messages });
  } catch (err) {
    next(err);
  }
});

router.post('/:leadId/pitch', async (req, res, next) => {
  try {
    const { channel = 'simulator' } = req.body || {};
    const result = await closerAgent.sendOpeningPitch({
      leadId: req.params.leadId,
      channel,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/:leadId/reply', async (req, res, next) => {
  try {
    const { text, channel = 'simulator' } = req.body || {};
    if (!text || !String(text).trim()) {
      return res.status(400).json({ error: 'Reply text is required.' });
    }
    const result = await closerAgent.handleOwnerReply({
      leadId: req.params.leadId,
      ownerText: text,
      channel,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/:leadId/send-live-link', async (req, res, next) => {
  try {
    const { liveUrl, channel = 'simulator' } = req.body || {};
    if (!liveUrl) {
      return res.status(400).json({ error: 'liveUrl is required.' });
    }
    const result = await closerAgent.sendLiveLinkMessage({
      leadId: req.params.leadId,
      liveUrl,
      channel,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
