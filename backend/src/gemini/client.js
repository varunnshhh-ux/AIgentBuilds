import { GoogleGenAI } from '@google/genai';
import { getConfig } from '../config/env.js';
import { GeminiRateLimiter } from './rateLimiter.js';

let cachedKey = null;
let cachedClient = null;

export const rateLimiter = new GeminiRateLimiter(getConfig().maxRpm);

export function refreshGeminiClient() {
  const cfg = getConfig();
  rateLimiter.setMaxRpm(cfg.maxRpm);
  cachedKey = null;
  cachedClient = null;
}

export function hasGeminiKey() {
  return Boolean(getConfig().geminiApiKey);
}

function getClient() {
  const cfg = getConfig();
  if (!cfg.geminiApiKey) {
    const err = new Error('GEMINI_API_KEY is not configured');
    err.code = 'MISSING_GEMINI_KEY';
    throw err;
  }
  if (!cachedClient || cachedKey !== cfg.geminiApiKey) {
    cachedClient = new GoogleGenAI({ apiKey: cfg.geminiApiKey });
    cachedKey = cfg.geminiApiKey;
  }
  return cachedClient;
}

function extractInteractionText(interaction) {
  if (typeof interaction?.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text;
  }
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  const chunks = [];
  for (const step of steps) {
    if (step?.type !== 'model_output' || !Array.isArray(step.content)) continue;
    for (const part of step.content) {
      if (part?.type === 'text' && typeof part.text === 'string') {
        chunks.push(part.text);
      }
    }
  }
  return chunks.join('\n').trim();
}

function parseJsonSafely(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) {
    throw new Error('Model returned empty JSON response');
  }
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) {
      return JSON.parse(fenced[1].trim());
    }
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
    }
    throw new Error(`Failed to parse JSON from model output: ${trimmed.slice(0, 160)}`);
  }
}

/**
 * Runs a single Gemini Interactions API turn via the rate-limited queue.
 * Uses gemini-helium (successor to deprecated gemini-2.5-flash) on v1 Interactions API.
 */
export async function runInteraction({
  agentName,
  purpose,
  input,
  systemInstruction,
  thinkingLevel = 'low',
  responseSchema = null,
  previousInteractionId = null,
  store = true,
}) {
  const cfg = getConfig();
  const ai = getClient();

  const payload = {
    model: cfg.geminiModel,
    input,
    store,
    generation_config: {
      thinking_level: thinkingLevel,
      max_output_tokens: 32768,
    },
  };

  if (systemInstruction) {
    payload.system_instruction = systemInstruction;
  }

  if (previousInteractionId) {
    payload.previous_interaction_id = previousInteractionId;
  }

  if (responseSchema) {
    payload.response_format = {
      type: 'text',
      mime_type: 'application/json',
      schema: responseSchema,
    };
  }

  const interaction = await rateLimiter.schedule({ agentName, purpose }, () =>
    ai.interactions.create(payload),
  );

  const rawText = extractInteractionText(interaction);
  const parsedJson = responseSchema ? parseJsonSafely(rawText) : null;

  return {
    id: interaction?.id || null,
    model: cfg.geminiModel,
    text: rawText,
    json: parsedJson,
    usage: interaction?.usage || null,
  };
}
