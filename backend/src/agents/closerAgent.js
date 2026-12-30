import { db } from '../db/database.js';
import { hasGeminiKey, runInteraction } from '../gemini/client.js';
import { demoCloserPitch, demoCloserReply } from '../services/demoFallback.js';
import { sendWhatsAppTextMessage } from '../services/whatsappService.js';
import { managerAgent } from './managerAgent.js';
import { orchestrator } from './orchestrator.js';

const CLOSER_REPLY_SCHEMA = {
  type: 'object',
  properties: {
    replyMessage: {
      type: 'string',
      description:
        'Warm, natural Indian Hinglish WhatsApp reply (2-4 short conversational lines, respectful, helpful, handling objections & collecting missing website details).',
    },
    extractedRequirements: {
      type: 'object',
      properties: {
        theme: { type: 'string', description: 'Preferred color mood / visual style if mentioned.' },
        pages: { type: 'string', description: 'Pages or sections requested.' },
        offerings: { type: 'string', description: 'Menu items, services, packages, or prices mentioned.' },
        contactWhatsapp: { type: 'string', description: 'Phone / WhatsApp CTA number or timings.' },
        photoNotes: { type: 'string', description: 'Photo preferences or ambience details.' },
        clientAgreed: { type: 'boolean', description: 'Whether the client agreed to see a free custom preview / proceed.' },
      },
      required: ['theme', 'pages', 'offerings', 'contactWhatsapp', 'photoNotes', 'clientAgreed'],
    },
    requirementsScore: {
      type: 'integer',
      description: 'Readiness percentage 0-100 across theme, pages, offerings/pricing, contact CTA, and photos.',
    },
    suggestedStage: {
      type: 'string',
      enum: ['in_conversation', 'requirements_ready'],
    },
  },
  required: ['replyMessage', 'extractedRequirements', 'requirementsScore', 'suggestedStage'],
};

function mergeRequirements(existing = {}, incoming = {}) {
  return {
    theme: incoming.theme?.trim() || existing.theme || '',
    pages: incoming.pages?.trim() || existing.pages || '',
    offerings: incoming.offerings?.trim() || existing.offerings || '',
    contactWhatsapp: incoming.contactWhatsapp?.trim() || existing.contactWhatsapp || '',
    photoNotes: incoming.photoNotes?.trim() || existing.photoNotes || '',
    clientAgreed: Boolean(incoming.clientAgreed || existing.clientAgreed),
  };
}

export const closerAgent = {
  async sendOpeningPitch({ leadId, channel = 'simulator', previewUrl = '' }) {
    const lead = await db.getLead(leadId);
    if (!lead) {
      throw new Error('Lead not found');
    }

    const campaign = lead.campaignId
      ? await db.getCampaign(lead.campaignId)
      : await db.getLatestCampaign();

    const isLive = hasGeminiKey();
    const mode = isLive ? 'live' : 'demo';

    orchestrator.setAgentState('closer', {
      status: 'thinking',
      mode,
      currentTask: previewUrl
        ? `Attaching teaser preview URL in Hinglish pitch for ${lead.name}`
        : `Drafting personalized Hinglish pitch for ${lead.name}`,
    });

    await orchestrator.log(
      'closer',
      'working',
      previewUrl
        ? `Crafting Pitch-First WhatsApp outreach with preview for ${lead.name}`
        : `Crafting WhatsApp opening pitch for ${lead.name}`,
      `${lead.category} in ${lead.city} (${lead.websiteStatus})${previewUrl ? ` | Teaser: ${previewUrl}` : ''}`,
      { mode, leadId: lead.id },
    );

    try {
      let draftPitch = '';
      let interactionId = lead.interactionId || '';

      if (isLive) {
        const previewInstructions = previewUrl
          ? `\n- IMPORTANT: You have ALREADY built a FREE custom teaser sample website for them! Include this EXACT URL verbatim in the message: ${previewUrl} and invite them to check it out and share changes (menu/colors/WhatsApp CTA).`
          : '\n- Offer to build a FREE custom website preview with zero obligation/advance so they can see it first.';

        const res = await runInteraction({
          agentName: 'Closer Agent',
          purpose: `Opening pitch for ${lead.name}`,
          thinkingLevel: 'low',
          systemInstruction: `You are a friendly, trustworthy Indian sales closer at a boutique web development agency.
Write a short, completely natural Indian Hinglish WhatsApp opening message (max 75 words).
Rules:
- Greet respectfully ("Namaste ji!" or "Hello Sir/Ma'am,").
- Reference their exact business name, city, rating (${lead.rating || 'great reviews'}), and their current online gap (${lead.websiteStatus}).${previewInstructions}
- Sound like a real person texting on WhatsApp, never robotic or spammy. No bullet lists, no hashtags.`,
          input: `Business: ${lead.name}\nCategory: ${lead.category}\nCity: ${lead.city}\nAddress: ${lead.address}\nRating: ${lead.rating} (${lead.reviewCount} reviews)\nWebsite Status: ${lead.websiteStatus}\n${previewUrl ? `Teaser Preview URL: ${previewUrl}\n` : ''}Campaign Guideline: ${campaign?.strategy?.hinglishToneGuideline || 'Warm local Indian Hinglish'}`,
          store: true,
        });
        draftPitch = res.text;
        interactionId = res.id || '';
      } else {
        draftPitch = demoCloserPitch({ lead, previewUrl });
      }

      // Mandatory Manager QA Gate
      const qa = await managerAgent.reviewOutgoingMessage({
        lead,
        draftMessage: draftPitch,
        purpose: previewUrl ? 'teaser pitch' : 'opening pitch',
        preservedUrl: previewUrl,
      });

      const savedMsg = await db.addMessage({
        leadId: lead.id,
        sender: 'Closer Agent',
        direction: 'outbound',
        channel,
        body: qa.finalMessage,
        qaApproved: qa.approved,
        qaScore: qa.qaScore,
        qaNotes: qa.qaNotes,
        originalDraft: qa.originalDraft,
        interactionId,
      });

      const updatedLead = await db.updateLead(lead.id, {
        pipelineStage: lead.pipelineStage === 'discovered' ? 'pitched' : lead.pipelineStage,
        interactionId,
      });

      let whatsappDispatch = null;
      if (channel === 'whatsapp') {
        whatsappDispatch = await sendWhatsAppTextMessage({
          toPhone: lead.phone,
          body: qa.finalMessage,
        });
      }

      orchestrator.setAgentState('closer', {
        status: 'idle',
        mode,
        currentTask: `Opening pitch delivered to ${lead.name}`,
        lastOutput: qa.finalMessage,
      });

      await orchestrator.log(
        'closer',
        'completed',
        `Sent opening pitch to ${lead.name}`,
        `QA Score ${qa.qaScore}/100 | Channel: ${channel}`,
        { mode, leadId: lead.id },
      );

      orchestrator.emitDataUpdate('message_new', { leadId: lead.id, message: savedMsg });
      orchestrator.emitDataUpdate('lead_update', { leadId: lead.id });

      return { lead: updatedLead, message: savedMsg, qa, whatsappDispatch };
    } catch (err) {
      orchestrator.setAgentState('closer', {
        status: 'error',
        currentTask: `Closer pitch failed: ${err.message}`,
      });
      await orchestrator.log('closer', 'error', 'Closer opening pitch failed', err.message, {
        mode,
        leadId: lead.id,
      });
      throw err;
    }
  },

  async handleOwnerReply({ leadId, ownerText, channel = 'simulator' }) {
    const cleanText = String(ownerText || '').trim();
    if (!cleanText) {
      throw new Error('Reply text cannot be empty');
    }

    const lead = await db.getLead(leadId);
    if (!lead) {
      throw new Error('Lead not found');
    }

    const inboundMsg = await db.addMessage({
      leadId: lead.id,
      sender: 'Business Owner',
      direction: 'inbound',
      channel,
      body: cleanText,
      qaApproved: true,
      qaScore: 100,
    });

    orchestrator.emitDataUpdate('message_new', { leadId: lead.id, message: inboundMsg });

    const history = await db.listMessages(lead.id);
    const isLive = hasGeminiKey();
    const mode = isLive ? 'live' : 'demo';

    orchestrator.setAgentState('closer', {
      status: 'thinking',
      mode,
      currentTask: `Replying to ${lead.name} in natural Hinglish`,
    });

    await orchestrator.log(
      'closer',
      'working',
      `Received reply from ${lead.name}`,
      cleanText.slice(0, 120),
      { mode, leadId: lead.id },
    );

    try {
      let closerOut;
      let interactionId = lead.interactionId || '';

      if (isLive) {
        const transcript = history
          .slice(-12)
          .map((m) => `${m.direction === 'inbound' ? 'Owner' : 'Closer'}: ${m.body}`)
          .join('\n');

        const res = await runInteraction({
          agentName: 'Closer Agent',
          purpose: `Sales reply for ${lead.name}`,
          thinkingLevel: 'low',
          previousInteractionId: lead.interactionId || null,
          systemInstruction: `You are a skilled, empathetic Indian WhatsApp Sales Closer for an AI Web Agency.
Goals:
1. Reply in warm, natural Indian Hinglish (2-4 short WhatsApp lines, polite, zero pushiness).
2. Handle pricing/budget/Instagram objections naturally: reinforce that the custom preview is 100% FREE first, and if liked, starter launch is INR 4,999 one-time.
3. Collect exact website requirements naturally: (a) color/visual theme, (b) pages/sections, (c) menu/services with sample prices, (d) WhatsApp/contact CTA & hours, (e) photos/vibe.
4. Populate extractedRequirements & requirementsScore (0-100) accurately based on the entire conversation so far.
Return strictly valid JSON.`,
          input: `Business Context: ${lead.name} (${lead.category}, ${lead.city}, Phone: ${lead.phone}, Address: ${lead.address}).\nCurrent extracted requirements: ${JSON.stringify(lead.requirements || {})}\nRecent conversation:\n${transcript}\n\nLatest Owner Message: "${cleanText}"`,
          responseSchema: CLOSER_REPLY_SCHEMA,
          store: true,
        });

        closerOut = res.json;
        interactionId = res.id || interactionId;
      } else {
        closerOut = demoCloserReply({ lead, messages: history, ownerMessage: cleanText });
      }

      // Mandatory Manager QA Gate before sending reply
      const qa = await managerAgent.reviewOutgoingMessage({
        lead,
        draftMessage: closerOut.replyMessage,
        purpose: 'sales reply',
      });

      const mergedReqs = mergeRequirements(lead.requirements, closerOut.extractedRequirements);
      const nextScore = Math.max(
        Number(lead.requirementsScore || 0),
        Number(closerOut.requirementsScore || 0),
      );
      const nextStage =
        lead.pipelineStage === 'website_built'
          ? 'website_built'
          : nextScore >= 60 || closerOut.suggestedStage === 'requirements_ready'
            ? 'requirements_ready'
            : 'in_conversation';

      const outboundMsg = await db.addMessage({
        leadId: lead.id,
        sender: 'Closer Agent',
        direction: 'outbound',
        channel,
        body: qa.finalMessage,
        qaApproved: qa.approved,
        qaScore: qa.qaScore,
        qaNotes: qa.qaNotes,
        originalDraft: qa.originalDraft,
        interactionId,
      });

      const updatedLead = await db.updateLead(lead.id, {
        pipelineStage: nextStage,
        requirements: mergedReqs,
        requirementsScore: nextScore,
        interactionId,
      });

      let whatsappDispatch = null;
      if (channel === 'whatsapp') {
        whatsappDispatch = await sendWhatsAppTextMessage({
          toPhone: lead.phone,
          body: qa.finalMessage,
        });
      }

      orchestrator.setAgentState('closer', {
        status: 'idle',
        mode,
        currentTask: `Conversation active with ${lead.name} (${nextScore}% reqs captured)`,
        lastOutput: qa.finalMessage,
      });

      await orchestrator.log(
        'closer',
        'completed',
        `Replied to ${lead.name} (${nextScore}% requirements ready)`,
        `Stage: ${nextStage} | QA: ${qa.qaScore}/100`,
        { mode, leadId: lead.id },
      );

      orchestrator.emitDataUpdate('message_new', { leadId: lead.id, message: outboundMsg });
      orchestrator.emitDataUpdate('lead_update', { leadId: lead.id });

      return {
        lead: updatedLead,
        inboundMessage: inboundMsg,
        outboundMessage: outboundMsg,
        qa,
        whatsappDispatch,
      };
    } catch (err) {
      orchestrator.setAgentState('closer', {
        status: 'error',
        currentTask: `Closer reply failed: ${err.message}`,
      });
      await orchestrator.log('closer', 'error', 'Closer reply failed', err.message, {
        mode,
        leadId: lead.id,
      });
      throw err;
    }
  },

  async sendLiveLinkMessage({ leadId, liveUrl, channel = 'simulator' }) {
    const lead = await db.getLead(leadId);
    if (!lead) throw new Error('Lead not found');
    if (!liveUrl) throw new Error('liveUrl is required');

    const isLive = hasGeminiKey();
    const mode = isLive ? 'live' : 'demo';

    orchestrator.setAgentState('closer', {
      status: 'thinking',
      mode,
      currentTask: `Sending live Netlify URL to ${lead.name}`,
    });

    try {
      let draft = '';
      if (isLive) {
        const res = await runInteraction({
          agentName: 'Closer Agent',
          purpose: `Live site delivery message for ${lead.name}`,
          thinkingLevel: 'minimal',
          previousInteractionId: lead.interactionId || null,
          systemInstruction:
            'Write a warm, polite 2-3 sentence Indian Hinglish WhatsApp message delivering the newly deployed live website link to the business owner. Keep the exact URL verbatim and ask if they want any tweaks before final handover.',
          input: `Business: ${lead.name} (${lead.city})\nLive Deployed Website URL: ${liveUrl}`,
          store: true,
        });
        draft = res.text;
      } else {
        draft = `Namaste ji! Aapki ${lead.name} ki website ab LIVE ho chuki hai! Aap mobile ya laptop pe abhi check kar sakte hain: ${liveUrl} . Koi bhi photo, price ya text change karwana ho toh bata dijiyega!`;
      }

      const qa = await managerAgent.reviewOutgoingMessage({
        lead,
        draftMessage: draft,
        purpose: 'live site delivery',
        preservedUrl: liveUrl,
      });

      const savedMsg = await db.addMessage({
        leadId: lead.id,
        sender: 'Closer Agent',
        direction: 'outbound',
        channel,
        body: qa.finalMessage,
        qaApproved: qa.approved,
        qaScore: qa.qaScore,
        qaNotes: qa.qaNotes,
        originalDraft: qa.originalDraft,
        interactionId: lead.interactionId || '',
      });

      let whatsappDispatch = null;
      if (channel === 'whatsapp') {
        whatsappDispatch = await sendWhatsAppTextMessage({
          toPhone: lead.phone,
          body: qa.finalMessage,
        });
      }

      orchestrator.setAgentState('closer', {
        status: 'idle',
        mode,
        currentTask: `Delivered live site link to ${lead.name}`,
        lastOutput: qa.finalMessage,
      });

      await orchestrator.log(
        'closer',
        'completed',
        `Shared live deployment link with ${lead.name}`,
        liveUrl,
        { mode, leadId: lead.id },
      );

      orchestrator.emitDataUpdate('message_new', { leadId: lead.id, message: savedMsg });
      return { lead, message: savedMsg, qa, whatsappDispatch };
    } catch (err) {
      orchestrator.setAgentState('closer', {
        status: 'error',
        currentTask: `Failed sharing live link: ${err.message}`,
      });
      throw err;
    }
  },
};
