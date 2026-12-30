import express from 'express';
import { closerAgent } from '../agents/closerAgent.js';
import { orchestrator } from '../agents/orchestrator.js';
import { getConfig } from '../config/env.js';
import { db } from '../db/database.js';
import { parseWhatsAppWebhookPayload } from '../services/whatsappService.js';

const router = express.Router();

/**
 * Meta WhatsApp Cloud API webhook verification challenge handler.
 */
router.get('/whatsapp', (req, res) => {
  const cfg = getConfig();
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === cfg.whatsappVerifyToken) {
    return res.status(200).send(String(challenge || ''));
  }

  return res.status(403).json({
    error: 'Webhook verification failed. Verify WHATSAPP_VERIFY_TOKEN matches Settings.',
  });
});

/**
 * Meta WhatsApp Cloud API inbound message handler (also supports simplified test JSON payloads).
 */
router.post('/whatsapp', async (req, res, next) => {
  try {
    const events = parseWhatsAppWebhookPayload(req.body || {});
    if (events.length === 0) {
      return res.status(200).json({ status: 'ignored', reason: 'No inbound text messages found.' });
    }

    const processed = [];

    for (const ev of events) {
      let lead = await db.findLeadByPhone(ev.from);
      if (!lead) {
        const created = await db.upsertLeads([
          {
            name: ev.senderName || `WhatsApp Lead (${ev.from})`,
            category: 'Local Business',
            city: 'Inbound WhatsApp',
            address: `WhatsApp: ${ev.from}`,
            phone: ev.from,
            rating: 0,
            reviewCount: 0,
            websiteStatus: 'NO_WEBSITE',
            notes: 'Created automatically from inbound Meta WhatsApp webhook',
          },
        ]);
        lead = created[0];
        orchestrator.emitDataUpdate('lead_update', { leadId: lead.id });
      }

      const result = await closerAgent.handleOwnerReply({
        leadId: lead.id,
        ownerText: ev.text,
        channel: 'whatsapp',
      });

      processed.push({
        leadId: lead.id,
        leadName: lead.name,
        inbound: ev.text,
        reply: result.outboundMessage.body,
        whatsappDispatch: result.whatsappDispatch,
      });
    }

    res.status(200).json({ status: 'ok', processed });
  } catch (err) {
    next(err);
  }
});

export default router;
