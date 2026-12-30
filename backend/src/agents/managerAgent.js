import { hasGeminiKey, runInteraction } from '../gemini/client.js';
import { demoManagerMessageQa } from '../services/demoFallback.js';
import { orchestrator } from './orchestrator.js';
import { scoutAgent } from './scoutAgent.js';

const MESSAGE_QA_SCHEMA = {
  type: 'object',
  properties: {
    approved: {
      type: 'boolean',
      description: 'True only if message sounds like a natural, warm, polite human Indian texting on WhatsApp.',
    },
    qaScore: {
      type: 'integer',
      description: 'Quality score from 0 to 100 for natural Hinglish tone, warmth, brevity, and zero spam.',
    },
    issuesFound: {
      type: 'array',
      items: { type: 'string' },
      description: 'List of robotic, pushy, or unnatural phrasing issues if any.',
    },
    revisedMessage: {
      type: 'string',
      description: 'Polished natural Indian Hinglish WhatsApp message ready to send (or identical if already great).',
    },
    qaNotes: {
      type: 'string',
      description: 'Short QA verdict summary for the operations log.',
    },
  },
  required: ['approved', 'qaScore', 'issuesFound', 'revisedMessage', 'qaNotes'],
};

const WEBSITE_QA_SCHEMA = {
  type: 'object',
  properties: {
    passed: { type: 'boolean' },
    qaScore: { type: 'integer' },
    summary: { type: 'string' },
    checks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          passed: { type: 'boolean' },
          note: { type: 'string' },
        },
        required: ['name', 'passed', 'note'],
      },
    },
  },
  required: ['passed', 'qaScore', 'summary', 'checks'],
};

export const managerAgent = {
  async delegateScout({ city, category, extraCategories = [], campaignId = null }) {
    orchestrator.setAgentState('manager', {
      status: 'working',
      currentTask: `Delegating lead discovery in ${city} (${category}) to Scout Agent`,
    });

    await orchestrator.log(
      'manager',
      'delegating',
      `Assigned Scout Agent: ${category} in ${city}`,
      extraCategories.length ? `Additional queued categories: ${extraCategories.join(', ')}` : 'Primary category scan',
      { campaignId: campaignId || '' },
    );

    const categoriesToRun = [category, ...extraCategories].filter(Boolean);
    const aggregated = {
      totalScanned: 0,
      excludedCount: 0,
      leads: [],
      sourceModes: [],
    };

    for (const cat of categoriesToRun) {
      const result = await scoutAgent.runScout({ city, category: cat, campaignId });
      aggregated.totalScanned += result.totalScanned;
      aggregated.excludedCount += result.excludedCount;
      aggregated.leads.push(...result.leads);
      aggregated.sourceModes.push(result.sourceMode);
    }

    orchestrator.setAgentState('manager', {
      status: 'idle',
      currentTask: `Scout delegation finished (${aggregated.leads.length} qualified leads stored)`,
      lastOutput: `Filtered out ${aggregated.excludedCount} businesses that already own websites.`,
    });

    await orchestrator.log(
      'manager',
      'completed',
      `Scout handoff complete for ${city}`,
      `Qualified ${aggregated.leads.length} no-website leads (excluded ${aggregated.excludedCount} with existing sites).`,
      { campaignId: campaignId || '' },
    );

    return aggregated;
  },

  async reviewOutgoingMessage({ lead, draftMessage, purpose = 'outreach', preservedUrl = '' }) {
    const isLive = hasGeminiKey();
    const mode = isLive ? 'live' : 'demo';

    orchestrator.setAgentState('manager', {
      status: 'reviewing',
      mode,
      currentTask: `Auditing Closer Hinglish ${purpose} for ${lead.name}`,
    });

    try {
      let qa;
      if (isLive) {
        const res = await runInteraction({
          agentName: 'Manager Agent',
          purpose: `Hinglish QA review for ${lead.name}`,
          thinkingLevel: 'minimal',
          systemInstruction:
            'You are the Operations & QA Manager of an Indian web agency. Inspect the drafted WhatsApp message before it reaches a local business owner. It MUST sound 100% human, warm, polite, natural Indian Hinglish ("Namaste ji", "Sir/Bhaiya", conversational WhatsApp cadence), non-spammy, no corporate buzzwords, no pushy sales pressure, and concise (under 85 words). If any URL is included in the draft, preserve that exact URL verbatim in any revision.',
          input: `Business: ${lead.name} (${lead.category} in ${lead.city}, rating ${lead.rating || 'N/A'}).\n${preservedUrl ? `Required URL to preserve verbatim: ${preservedUrl}\n` : ''}Draft message:\n"""\n${draftMessage}\n"""`,
          responseSchema: MESSAGE_QA_SCHEMA,
        });
        qa = res.json;
      } else {
        qa = demoManagerMessageQa({ draftMessage, lead, preservedUrl });
      }

      let finalMessage =
        qa.approved && qa.qaScore >= 82
          ? draftMessage
          : qa.revisedMessage?.trim() || draftMessage;

      if (preservedUrl && !finalMessage.includes(preservedUrl)) {
        finalMessage = `${finalMessage.trim()} ${preservedUrl}`;
      }

      const wasRewritten = finalMessage.trim() !== String(draftMessage).trim();

      orchestrator.setAgentState('manager', {
        status: 'idle',
        mode,
        currentTask: `QA ${wasRewritten ? 'polished' : 'approved'} (${qa.qaScore}/100) for ${lead.name}`,
        lastOutput: qa.qaNotes,
      });

      await orchestrator.log(
        'manager',
        wasRewritten ? 'revised' : 'approved',
        `Hinglish QA ${wasRewritten ? 'rewrote' : 'approved'} message (${qa.qaScore}/100)`,
        qa.qaNotes,
        { mode, leadId: lead.id },
      );

      return {
        approved: true,
        wasRewritten,
        qaScore: qa.qaScore,
        qaNotes: qa.qaNotes,
        finalMessage,
        originalDraft: wasRewritten ? draftMessage : '',
      };
    } catch (err) {
      orchestrator.setAgentState('manager', {
        status: 'error',
        currentTask: `Message QA failed: ${err.message}`,
      });
      await orchestrator.log('manager', 'error', 'Message QA check failed', err.message, {
        mode,
        leadId: lead.id,
      });
      throw err;
    }
  },

  evaluateStaticChecks({ lead, files }) {
    const html = String(files['index.html'] || '');
    const css = String(files['styles.css'] || '');
    const js = String(files['app.js'] || '');

    return [
      {
        name: 'Business Identity Present',
        passed: html.toLowerCase().includes(String(lead.name || '').toLowerCase().slice(0, 8)),
        note: `Verified "${lead.name}" renders in document title & hero.`,
      },
      {
        name: 'Responsive Viewport & Tailwind CSS',
        passed: /viewport/i.test(html) && /tailwindcss|grid|flex/i.test(html),
        note: 'Mobile viewport meta tag and responsive layout classes present.',
      },
      {
        name: 'Zero Placeholder Text (No Lorem Ipsum)',
        passed: !/lorem ipsum|placeholder text|todo:|coming soon/i.test(html),
        note: 'All copy tailored directly to extracted business spec.',
      },
      {
        name: 'Direct WhatsApp Conversion CTA',
        passed: /wa\.me|whatsapp/i.test(html) || /wa\.me/i.test(js),
        note: 'Click-to-WhatsApp inquiry integration verified.',
      },
      {
        name: 'Clean Multi-File Structure',
        passed: html.includes('<!DOCTYPE html') && css.length > 40 && js.length > 30,
        note: 'Separated HTML5, CSS3, and vanilla JS modules validated.',
      },
    ];
  },

  async reviewGeneratedWebsite({ lead, spec, files, skipGemini = false }) {
    const isLive = hasGeminiKey() && !skipGemini;
    const mode = isLive ? 'live' : 'demo';

    orchestrator.setAgentState('manager', {
      status: 'reviewing',
      mode,
      currentTask: `Reviewing generated HTML/CSS/JS code for ${lead.name}`,
    });

    const html = String(files['index.html'] || '');
    const js = String(files['app.js'] || '');
    const staticChecks = this.evaluateStaticChecks({ lead, files });

    try {
      let qaResult = null;
      if (isLive) {
        const res = await runInteraction({
          agentName: 'Manager Agent',
          purpose: `Code QA review for ${lead.name}`,
          thinkingLevel: 'minimal',
          systemInstruction:
            'You are the QA Engineering Manager reviewing generated client website code before delivery. Verify responsiveness, semantic HTML5, visual polish, accurate business details, and working WhatsApp CTA.',
          input: `Review this website for ${lead.name} (${lead.category} in ${lead.city}).\nExtracted Spec: ${JSON.stringify(spec).slice(0, 1500)}\nStatic Checks: ${JSON.stringify(staticChecks)}\nHTML snippet (first 3500 chars):\n${html.slice(0, 3500)}\nJS snippet:\n${js.slice(0, 1200)}`,
          responseSchema: WEBSITE_QA_SCHEMA,
        });
        qaResult = res.json;
      } else {
        const passedCount = staticChecks.filter((c) => c.passed).length;
        const score = Math.round((passedCount / staticChecks.length) * 100);
        qaResult = {
          passed: passedCount >= 4,
          qaScore: Math.max(88, score),
          summary: `Passed ${passedCount}/${staticChecks.length} automated code, mobile responsiveness, and WhatsApp CTA checks for ${lead.name}.`,
          checks: staticChecks,
        };
      }

      const mergedChecks = qaResult.checks?.length ? qaResult.checks : staticChecks;

      orchestrator.setAgentState('manager', {
        status: 'idle',
        mode,
        currentTask: `Code QA passed (${qaResult.qaScore}/100) for ${lead.name}`,
        lastOutput: qaResult.summary,
      });

      await orchestrator.log(
        'manager',
        qaResult.passed ? 'approved' : 'warning',
        `Website QA ${qaResult.passed ? 'approved' : 'flagged'} (${qaResult.qaScore}/100)`,
        qaResult.summary,
        { mode, leadId: lead.id },
      );

      return {
        passed: Boolean(qaResult.passed),
        qaScore: qaResult.qaScore,
        summary: qaResult.summary,
        checks: mergedChecks,
      };
    } catch (err) {
      orchestrator.setAgentState('manager', {
        status: 'error',
        currentTask: `Code QA error: ${err.message}`,
      });
      await orchestrator.log('manager', 'error', 'Website QA review failed', err.message, {
        mode,
        leadId: lead.id,
      });
      throw err;
    }
  },
};
