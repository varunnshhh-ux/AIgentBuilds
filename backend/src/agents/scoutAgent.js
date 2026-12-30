import { db } from '../db/database.js';
import { hasGeminiKey, runInteraction } from '../gemini/client.js';
import { discoverBusinessesWithoutWebsites } from '../services/placesService.js';
import { orchestrator } from './orchestrator.js';

const SCOUT_ENRICH_SCHEMA = {
  type: 'object',
  properties: {
    notes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          pitchHook: { type: 'string' },
        },
        required: ['name', 'pitchHook'],
      },
    },
  },
  required: ['notes'],
};

export const scoutAgent = {
  async runScout({ city, category, campaignId = null }) {
    const cleanCity = String(city || 'Jaipur').trim();
    const cleanCategory = String(category || 'Cafes').trim();
    const isLiveGemini = hasGeminiKey();

    orchestrator.setAgentState('scout', {
      status: 'working',
      mode: isLiveGemini ? 'live' : 'demo',
      currentTask: `Scanning ${cleanCategory} in ${cleanCity} & filtering out official websites`,
    });

    await orchestrator.log(
      'scout',
      'working',
      `Scanning ${cleanCategory} in ${cleanCity}`,
      'Filtering out businesses that already have official custom domains; keeping no-site, Instagram-only, Justdial-only, and Maps-only leads.',
      { campaignId: campaignId || '' },
    );

    try {
      const discovery = await discoverBusinessesWithoutWebsites({
        city: cleanCity,
        category: cleanCategory,
      });

      let enrichedLeads = discovery.qualifiedLeads.map((l) => ({
        ...l,
        campaignId,
      }));

      // Single batched Gemini enrichment pass (free-tier friendly!) when API key is configured
      if (isLiveGemini && enrichedLeads.length > 0) {
        try {
          const compact = enrichedLeads.map((l) => ({
            name: l.name,
            category: l.category,
            rating: l.rating,
            websiteStatus: l.websiteStatus,
          }));
          const enrichRes = await runInteraction({
            agentName: 'Scout Agent',
            purpose: `Qualifying ${compact.length} leads in ${cleanCity}`,
            thinkingLevel: 'minimal',
            systemInstruction:
              'You are a Lead Qualification Scout for an Indian web development agency. For each discovered business, write a concise 1-sentence outreach hook noting their Google rating and missing website opportunity.',
            input: `Qualify these ${cleanCity} leads:\n${JSON.stringify(compact)}`,
            responseSchema: SCOUT_ENRICH_SCHEMA,
          });
          const hookMap = new Map(
            (enrichRes.json?.notes || []).map((n) => [n.name.toLowerCase(), n.pitchHook]),
          );
          enrichedLeads = enrichedLeads.map((l) => ({
            ...l,
            notes: hookMap.get(l.name.toLowerCase()) || l.notes,
          }));
        } catch (enrichErr) {
          await orchestrator.log(
            'scout',
            'warning',
            'Skipped optional Gemini enrichment',
            enrichErr.message,
            { mode: 'live', campaignId: campaignId || '' },
          );
        }
      }

      const savedLeads = await db.upsertLeads(enrichedLeads);

      const sourceLabelMap = {
        google_places_live: 'Google Places API (Live)',
        osm_overpass_live: 'OpenStreetMap Overpass (Free Live Scraper)',
        osm_ddg_live: 'OSM Overpass + DuckDuckGo Public (Free Live Scraper)',
        ddg_public_live: 'DuckDuckGo Public Search (Free Live Scraper)',
        demo_scraper: 'Demo Directory Scraper (Offline Fallback)',
      };
      const sourceLabel = sourceLabelMap[discovery.sourceMode] || 'Lead Scraper';
      const agentMode = discovery.sourceMode === 'demo_scraper' ? 'demo' : 'live';

      orchestrator.setAgentState('scout', {
        status: 'idle',
        mode: agentMode,
        currentTask: `Found ${savedLeads.length} qualified ${cleanCategory} leads in ${cleanCity}`,
        lastOutput: `${sourceLabel}: Scanned ${discovery.totalScanned}, excluded ${discovery.excludedCount} with official sites.`,
      });

      await orchestrator.log(
        'scout',
        'completed',
        `Discovered ${savedLeads.length} leads (${cleanCategory} · ${cleanCity})`,
        `${sourceLabel} | Scanned ${discovery.totalScanned} -> Excluded ${discovery.excludedCount} with official websites -> Saved ${savedLeads.length} qualified leads.${discovery.scraperNotes?.length ? ` (${discovery.scraperNotes.join('; ')})` : ''}`,
        {
          mode: agentMode,
          campaignId: campaignId || '',
        },
      );

      orchestrator.emitDataUpdate('lead_update', {
        city: cleanCity,
        category: cleanCategory,
        count: savedLeads.length,
      });

      return {
        sourceMode: discovery.sourceMode,
        totalScanned: discovery.totalScanned,
        excludedCount: discovery.excludedCount,
        excludedSample: discovery.excludedSample,
        leads: savedLeads,
      };
    } catch (err) {
      orchestrator.setAgentState('scout', {
        status: 'error',
        currentTask: `Scout error: ${err.message}`,
      });
      await orchestrator.log('scout', 'error', 'Scout lead discovery failed', err.message, {
        campaignId: campaignId || '',
      });
      throw err;
    }
  },
};
