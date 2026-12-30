import { db } from '../db/database.js';
import { hasGeminiKey, runInteraction } from '../gemini/client.js';
import { demoCeoStrategy } from '../services/demoFallback.js';
import { orchestrator } from './orchestrator.js';
import { managerAgent } from './managerAgent.js';

const CEO_STRATEGY_SCHEMA = {
  type: 'object',
  properties: {
    goalSummary: { type: 'string', description: 'Strategic campaign mission in 1-2 crisp sentences.' },
    targetLeadsGoal: { type: 'integer', description: 'Recommended number of qualified leads to discover.' },
    previewConversionTargetPct: { type: 'integer', description: 'Target percentage of leads receiving a free preview.' },
    recommendedOffer: { type: 'string', description: 'Clear low-friction India-market offer with INR pricing anchor.' },
    hinglishToneGuideline: { type: 'string', description: 'Cultural and Hinglish tone rules for the Closer.' },
    pitchAngles: {
      type: 'array',
      items: { type: 'string' },
      description: 'Three actionable outreach angles tailored to this area and niche.',
    },
    kpis: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          target: { type: 'string' },
        },
        required: ['label', 'target'],
      },
    },
    categoriesToScout: {
      type: 'array',
      items: { type: 'string' },
      description: 'Individual business categories extracted from the user niche (e.g. Cafes, Gyms, Real Estate).',
    },
  },
  required: [
    'goalSummary',
    'targetLeadsGoal',
    'previewConversionTargetPct',
    'recommendedOffer',
    'hinglishToneGuideline',
    'pitchAngles',
    'kpis',
    'categoriesToScout',
  ],
};

export const ceoAgent = {
  async launchCampaign({ area, niche, autoScout = true }) {
    const cleanArea = String(area || 'Jaipur').trim();
    const cleanNiche = String(niche || 'Cafes, Gyms, and Real Estate offices').trim();
    const isLive = hasGeminiKey();
    const mode = isLive ? 'live' : 'demo';

    orchestrator.setAgentState('ceo', {
      status: 'thinking',
      mode,
      currentTask: `Formulating outreach strategy for "${cleanNiche}" in ${cleanArea}`,
    });

    await orchestrator.log(
      'ceo',
      'thinking',
      `Analyzing market opportunity in ${cleanArea}`,
      `Target niche: ${cleanNiche}`,
      { mode },
    );

    try {
      let strategy;
      if (isLive) {
        const res = await runInteraction({
          agentName: 'CEO Agent',
          purpose: `Campaign strategy for ${cleanArea}`,
          thinkingLevel: 'low',
          systemInstruction:
            'You are the CEO Strategist of an elite AI Web Development Agency in India. You design practical, high-conversion local outreach campaigns targeting profitable Indian SMEs without official websites. Return strictly valid JSON matching the schema.',
          input: `Create a focused campaign strategy for target area: "${cleanArea}" and target business niche: "${cleanNiche}". Include realistic INR pricing anchor, cultural Hinglish guidance, 3 pitch angles, 4 KPIs, and split the niche into up to 3 clean scout categories.`,
          responseSchema: CEO_STRATEGY_SCHEMA,
        });
        strategy = res.json;
      } else {
        strategy = demoCeoStrategy({ area: cleanArea, niche: cleanNiche });
      }

      const campaign = await db.createCampaign({
        area: cleanArea,
        niche: cleanNiche,
        goalSummary: strategy.goalSummary,
        strategy,
        mode,
      });

      orchestrator.setAgentState('ceo', {
        status: 'idle',
        mode,
        currentTask: `Campaign active in ${cleanArea} (${strategy.categoriesToScout?.join(', ')})`,
        lastOutput: strategy.goalSummary,
      });

      await orchestrator.log(
        'ceo',
        'completed',
        `Issued strategic directive for ${cleanArea}`,
        `Offer: ${strategy.recommendedOffer} | Categories: ${(strategy.categoriesToScout || []).join(', ')}`,
        { mode, campaignId: campaign.id },
      );

      orchestrator.emitDataUpdate('campaign_new', campaign);

      let scoutSummary = null;
      if (autoScout) {
        const categories = (strategy.categoriesToScout || []).slice(0, 3);
        const primaryCategory = categories[0] || cleanNiche;
        scoutSummary = await managerAgent.delegateScout({
          city: cleanArea,
          category: primaryCategory,
          extraCategories: categories.slice(1),
          campaignId: campaign.id,
        });
      }

      return { campaign, scoutSummary };
    } catch (err) {
      orchestrator.setAgentState('ceo', {
        status: 'error',
        currentTask: `Strategy error: ${err.message}`,
      });
      await orchestrator.log('ceo', 'error', 'CEO strategy generation failed', err.message, { mode });
      throw err;
    }
  },
};
