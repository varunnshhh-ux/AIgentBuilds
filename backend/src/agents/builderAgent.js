import fs from 'node:fs';
import path from 'node:path';
import { getConfig, getPaths } from '../config/env.js';
import { db } from '../db/database.js';
import { hasGeminiKey, runInteraction } from '../gemini/client.js';
import {
  buildSelfContainedPreviewHtml,
  buildWebsiteBundleFromSpec,
  demoExtractSpec,
} from '../services/demoFallback.js';
import { managerAgent } from './managerAgent.js';
import { orchestrator } from './orchestrator.js';

const SPEC_EXTRACTION_SCHEMA = {
  type: 'object',
  properties: {
    businessName: { type: 'string' },
    tagline: { type: 'string' },
    category: { type: 'string' },
    city: { type: 'string' },
    address: { type: 'string' },
    phone: { type: 'string' },
    whatsappNumber: { type: 'string', description: 'Digits only including 91 country code, e.g. 919829011223' },
    hours: { type: 'string' },
    theme: {
      type: 'object',
      properties: {
        paletteName: { type: 'string' },
        primaryHex: { type: 'string' },
        accentHex: { type: 'string' },
        styleMode: { type: 'string', enum: ['dark', 'light'] },
        fontPairing: { type: 'string' },
      },
      required: ['paletteName', 'primaryHex', 'accentHex', 'styleMode', 'fontPairing'],
    },
    pagesOrSections: { type: 'array', items: { type: 'string' } },
    offerings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          description: { type: 'string' },
          price: { type: 'string' },
          badge: { type: 'string' },
        },
        required: ['name', 'description', 'price', 'badge'],
      },
    },
    ctaText: { type: 'string' },
    photoSubjects: { type: 'array', items: { type: 'string' } },
    highlights: { type: 'array', items: { type: 'string' } },
    clientNotesFromChat: { type: 'string' },
  },
  required: [
    'businessName',
    'tagline',
    'category',
    'city',
    'address',
    'phone',
    'whatsappNumber',
    'hours',
    'theme',
    'pagesOrSections',
    'offerings',
    'ctaText',
    'photoSubjects',
    'highlights',
    'clientNotesFromChat',
  ],
};

const WEBSITE_CODE_SCHEMA = {
  type: 'object',
  properties: {
    indexHtml: {
      type: 'string',
      description:
        'Complete semantic HTML5 page using Tailwind CSS CDN (<script src="https://cdn.tailwindcss.com"></script>), Google Fonts, <link rel="stylesheet" href="./styles.css" />, and <script src="./app.js"></script>. Must include responsive header, hero, offerings/menu cards with prices, highlights, location/hours, interactive WhatsApp inquiry form, and direct wa.me CTA buttons.',
    },
    stylesCss: {
      type: 'string',
      description: 'Clean custom CSS variables, typography, smooth scroll, and micro-interactions.',
    },
    appJs: {
      type: 'string',
      description: 'Clean vanilla JavaScript for mobile menu toggle, interactive filters/tabs if helpful, and WhatsApp inquiry form submission opening https://wa.me/...',
    },
  },
  required: ['indexHtml', 'stylesCss', 'appJs'],
};

function persistSiteToDisk(leadId, files, previewHtml) {
  const siteDir = path.join(getPaths().generatedSitesDir, leadId);
  fs.mkdirSync(siteDir, { recursive: true });
  for (const [filename, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(siteDir, filename), String(content), 'utf8');
  }
  fs.writeFileSync(path.join(siteDir, 'preview.html'), String(previewHtml), 'utf8');
  return siteDir;
}

export const builderAgent = {
  /**
   * Pitch-First Mini-Demo Generator:
   * Rapidly builds a tailored teaser landing page using lead metadata (name, category, address, rating)
   * and returns the saved site + shareable PUBLIC_BASE_URL preview link.
   */
  async buildTeaserPreview({ leadId }) {
    const lead = await db.getLead(leadId);
    if (!lead) throw new Error('Lead not found');

    const cfg = getConfig();
    const isLive = hasGeminiKey();
    const mode = isLive ? 'live' : 'demo';

    orchestrator.setAgentState('builder', {
      status: 'working',
      mode,
      currentTask: `Generating Pitch-First teaser preview for ${lead.name}`,
    });

    await orchestrator.log(
      'builder',
      'working',
      `Building Pitch-First teaser website for ${lead.name}`,
      `${lead.category} in ${lead.city} | Rating: ${lead.rating || 'New'}★`,
      { mode, leadId: lead.id },
    );

    try {
      const spec = demoExtractSpec({ lead, messages: [] });
      let files;
      let previewHtml;

      if (isLive) {
        const codeRes = await runInteraction({
          agentName: 'Web Builder Agent',
          purpose: `Fast teaser site for ${lead.name}`,
          thinkingLevel: 'minimal',
          systemInstruction: `You are a fast Frontend Web Builder creating a Pitch-First sample landing page for a local Indian business before pitching them.
Generate crisp, modern, responsive HTML5 + Tailwind CSS CDN + CSS + JS split into indexHtml, stylesCss, and appJs.
Include their business name, category, address, rating, curated category offerings with INR prices, and a direct WhatsApp CTA (${spec.whatsappNumber}).
Use <link rel="stylesheet" href="./styles.css" /> and <script src="./app.js"></script>. No broken external image URLs. Return valid JSON.`,
          input: `Create a high-converting teaser preview from this profile:\n${JSON.stringify(spec, null, 2)}`,
          responseSchema: WEBSITE_CODE_SCHEMA,
        });
        const generated = codeRes.json;
        files = {
          'index.html': generated.indexHtml,
          'styles.css': generated.stylesCss,
          'app.js': generated.appJs,
          'spec.json': JSON.stringify(spec, null, 2),
        };
        previewHtml = buildSelfContainedPreviewHtml(
          generated.indexHtml,
          generated.stylesCss,
          generated.appJs,
        );
      } else {
        const bundle = buildWebsiteBundleFromSpec(spec);
        files = bundle.files;
        previewHtml = bundle.previewHtml;
      }

      const qa = await managerAgent.reviewGeneratedWebsite({
        lead,
        spec,
        files,
        skipGemini: true,
      });

      persistSiteToDisk(lead.id, files, previewHtml);

      const savedSite = await db.saveWebsite({
        leadId: lead.id,
        businessName: spec.businessName || lead.name,
        spec,
        files,
        previewHtml,
        qaScore: qa.qaScore,
        qaNotes: `Teaser Preview: ${qa.summary}`,
        qaChecks: qa.checks,
        qaPassed: qa.passed,
        mode,
        isTeaser: true,
      });

      const previewUrl = `${cfg.publicBaseUrl}/api/websites/${savedSite.id}/preview`;

      orchestrator.setAgentState('builder', {
        status: 'idle',
        mode,
        currentTask: `Teaser preview live for ${lead.name}`,
        lastOutput: previewUrl,
      });

      await orchestrator.log(
        'builder',
        'completed',
        `Generated Pitch-First teaser for ${lead.name}`,
        `Shareable URL: ${previewUrl}`,
        { mode, leadId: lead.id },
      );

      orchestrator.emitDataUpdate('website_new', {
        leadId: lead.id,
        websiteId: savedSite.id,
      });
      orchestrator.emitDataUpdate('lead_update', { leadId: lead.id });

      return { website: savedSite, previewUrl };
    } catch (err) {
      orchestrator.setAgentState('builder', {
        status: 'error',
        currentTask: `Teaser generation error: ${err.message}`,
      });
      await orchestrator.log('builder', 'error', 'Teaser website failed', err.message, {
        mode,
        leadId: lead.id,
      });
      throw err;
    }
  },

  async buildWebsiteFromChat({ leadId }) {
    const lead = await db.getLead(leadId);
    if (!lead) {
      throw new Error('Lead not found');
    }

    const messages = await db.listMessages(lead.id);
    const isLive = hasGeminiKey();
    const mode = isLive ? 'live' : 'demo';

    orchestrator.setAgentState('builder', {
      status: 'thinking',
      mode,
      currentTask: `Extracting JSON requirements from chat for ${lead.name}`,
    });

    await orchestrator.log(
      'builder',
      'working',
      `Extracting client requirements for ${lead.name}`,
      `Parsing ${messages.length} chat messages + lead profile into structured JSON spec.`,
      { mode, leadId: lead.id },
    );

    try {
      const transcript =
        messages.length > 0
          ? messages.map((m) => `${m.sender}: ${m.body}`).join('\n')
          : 'No chat messages yet; infer ideal boutique structure from business category and city.';

      // Step 1: Requirement Extractor
      let spec;
      if (isLive) {
        const specRes = await runInteraction({
          agentName: 'Web Builder Agent',
          purpose: `Extract JSON spec for ${lead.name}`,
          thinkingLevel: 'low',
          systemInstruction:
            'You are the Requirement Extractor Agent. Analyze the sales chat and business profile to synthesize a complete, realistic, production-ready website specification JSON. Fill any gaps intelligently to match the exact local Indian business niche and city (using realistic INR prices if pricing was not finalized). Never use placeholder gibberish.',
          input: `Lead Profile: ${JSON.stringify({
            name: lead.name,
            category: lead.category,
            city: lead.city,
            address: lead.address,
            phone: lead.phone,
            rating: lead.rating,
            reviewCount: lead.reviewCount,
            capturedRequirements: lead.requirements,
          })}\n\nChat Transcript:\n${transcript}`,
          responseSchema: SPEC_EXTRACTION_SCHEMA,
        });
        spec = specRes.json;
      } else {
        spec = demoExtractSpec({ lead, messages });
      }

      orchestrator.setAgentState('builder', {
        status: 'working',
        mode,
        currentTask: `Generating responsive HTML5 + Tailwind + JS site for ${lead.name}`,
        lastOutput: `Theme: ${spec.theme?.paletteName} | Sections: ${(spec.pagesOrSections || []).join(', ')}`,
      });

      await orchestrator.log(
        'builder',
        'working',
        `Building responsive website bundle for ${lead.name}`,
        `Palette: ${spec.theme?.paletteName} (${spec.theme?.styleMode}) | ${(spec.offerings || []).length} offerings`,
        { mode, leadId: lead.id },
      );

      // Step 2: Code Generation
      let files;
      let previewHtml;

      if (isLive) {
        const codeRes = await runInteraction({
          agentName: 'Web Builder Agent',
          purpose: `Generate website code for ${lead.name}`,
          thinkingLevel: 'medium',
          systemInstruction: `You are an elite Frontend Web Builder Agent.
Generate a complete, polished, responsive modern website split cleanly into indexHtml, stylesCss, and appJs.
Technical requirements:
1. indexHtml MUST include <meta name="viewport" content="width=device-width, initial-scale=1.0" />, <script src="https://cdn.tailwindcss.com"></script>, Google Fonts, <link rel="stylesheet" href="./styles.css" />, and <script src="./app.js"></script>.
2. Match the extracted spec's styleMode (${spec.theme?.styleMode}), palette (${spec.theme?.primaryHex} / ${spec.theme?.accentHex}), business name, address, hours, phone, offerings with INR prices, and highlights.
3. Do NOT use broken external image URLs that fail offline; craft rich inline SVG accents, gradient cards, or crisp CSS visual blocks instead.
4. Every CTA and the inquiry form MUST link/submit directly to WhatsApp (https://wa.me/${spec.whatsappNumber}).
5. Make navigation mobile-responsive with a working hamburger menu in appJs.
6. Zero lorem ipsum, zero unfinished placeholders. Return strictly valid JSON matching the schema.`,
          input: `Website Specification JSON:\n${JSON.stringify(spec, null, 2)}`,
          responseSchema: WEBSITE_CODE_SCHEMA,
        });

        const generated = codeRes.json;
        files = {
          'index.html': generated.indexHtml,
          'styles.css': generated.stylesCss,
          'app.js': generated.appJs,
          'spec.json': JSON.stringify(spec, null, 2),
        };
        previewHtml = buildSelfContainedPreviewHtml(
          generated.indexHtml,
          generated.stylesCss,
          generated.appJs,
        );
      } else {
        const bundle = buildWebsiteBundleFromSpec(spec);
        files = bundle.files;
        previewHtml = bundle.previewHtml;
      }

      // Step 3: Manager QA Gate
      const qa = await managerAgent.reviewGeneratedWebsite({ lead, spec, files });

      persistSiteToDisk(lead.id, files, previewHtml);

      const savedSite = await db.saveWebsite({
        leadId: lead.id,
        businessName: spec.businessName || lead.name,
        spec,
        files,
        previewHtml,
        qaScore: qa.qaScore,
        qaNotes: qa.summary,
        qaChecks: qa.checks,
        qaPassed: qa.passed,
        mode,
      });

      await db.updateLead(lead.id, {
        requirements: { ...(lead.requirements || {}), extractedSpecSummary: spec.tagline },
        requirementsScore: 100,
        pipelineStage: 'website_built',
      });

      orchestrator.setAgentState('builder', {
        status: 'idle',
        mode,
        currentTask: `Website ready for ${lead.name} (QA ${qa.qaScore}/100)`,
        lastOutput: `Generated index.html, styles.css, app.js & spec.json`,
      });

      await orchestrator.log(
        'builder',
        'completed',
        `Delivered website preview for ${lead.name}`,
        `QA Score: ${qa.qaScore}/100 | Files: index.html, styles.css, app.js, spec.json`,
        { mode, leadId: lead.id },
      );

      orchestrator.emitDataUpdate('website_new', {
        leadId: lead.id,
        websiteId: savedSite.id,
      });
      orchestrator.emitDataUpdate('lead_update', { leadId: lead.id });

      return savedSite;
    } catch (err) {
      orchestrator.setAgentState('builder', {
        status: 'error',
        currentTask: `Web Builder error: ${err.message}`,
      });
      await orchestrator.log('builder', 'error', 'Website generation failed', err.message, {
        mode,
        leadId: lead.id,
      });
      throw err;
    }
  },
};
