import express from 'express';
import { managerAgent } from '../agents/managerAgent.js';
import { orchestrator } from '../agents/orchestrator.js';
import { db } from '../db/database.js';

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const leads = await db.listLeads({
      search: String(req.query.search || ''),
      category: String(req.query.category || ''),
      stage: String(req.query.stage || ''),
    });
    res.json({ leads });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const lead = await db.getLead(req.params.id);
    if (!lead) return res.status(404).json({ error: 'Lead not found' });
    const [messages, website] = await Promise.all([
      db.listMessages(lead.id),
      db.getLatestWebsiteForLead(lead.id),
    ]);
    res.json({ lead, messages, website });
  } catch (err) {
    next(err);
  }
});

router.post('/scout', async (req, res, next) => {
  try {
    const { city, category, campaignId = null } = req.body || {};
    if (!city || !category) {
      return res.status(400).json({ error: 'city and category are required.' });
    }
    const result = await managerAgent.delegateScout({ city, category, campaignId });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const updated = await db.updateLead(req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ error: 'Lead not found' });
    orchestrator.emitDataUpdate('lead_update', { leadId: updated.id });
    res.json({ lead: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const result = await db.deleteLead(req.params.id);
    orchestrator.emitDataUpdate('lead_update', { deletedId: req.params.id });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
