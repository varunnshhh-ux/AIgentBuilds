import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_ROOT = path.resolve(__dirname, '..', '..');
const ENV_PATH = path.join(BACKEND_ROOT, '.env');
const DATA_DIR = path.join(BACKEND_ROOT, 'data');
const GENERATED_SITES_DIR = path.join(BACKEND_ROOT, 'generated_sites');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(GENERATED_SITES_DIR, { recursive: true });

if (fs.existsSync(ENV_PATH)) {
  dotenv.config({ path: ENV_PATH, override: false });
}

const DEPRECATED_MODELS = new Set([
  'gemini-2.5-flash',
  'gemini-2.5-pro',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-3.5-flash',
  'gemini-3.7-flash',
]);

function normalizeModel(rawModel) {
  const candidate = (rawModel || '').trim();
  if (!candidate || DEPRECATED_MODELS.has(candidate)) {
    return 'gemini-helium';
  }
  return candidate;
}

function maskSecret(secret) {
  const clean = (secret || '').trim();
  if (!clean) return '';
  if (clean.length <= 8) return '••••••••';
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}

function sanitizeEnvValue(val) {
  return String(val ?? '')
    .replace(/[\r\n]/g, '')
    .trim();
}

export function getPaths() {
  return {
    backendRoot: BACKEND_ROOT,
    envPath: ENV_PATH,
    dataDir: DATA_DIR,
    generatedSitesDir: GENERATED_SITES_DIR,
  };
}

export function getConfig() {
  const port = Number.parseInt(process.env.PORT || '4000', 10) || 4000;
  const maxRpmRaw = Number.parseInt(process.env.GEMINI_MAX_RPM || '10', 10);
  const maxRpm = Number.isFinite(maxRpmRaw) ? Math.min(Math.max(maxRpmRaw, 1), 60) : 10;
  const rawPublicBase = (process.env.PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');

  return {
    port,
    frontendOrigin: (process.env.FRONTEND_ORIGIN || 'http://localhost:5173').trim(),
    publicBaseUrl: rawPublicBase || `http://localhost:${port}`,
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    geminiModel: normalizeModel(process.env.GEMINI_MODEL),
    maxRpm,
    googlePlacesApiKey: (process.env.GOOGLE_PLACES_API_KEY || '').trim(),
    netlifyAuthToken: (process.env.NETLIFY_AUTH_TOKEN || '').trim(),
    whatsappToken: (process.env.WHATSAPP_TOKEN || '').trim(),
    whatsappPhoneNumberId: (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim(),
    whatsappVerifyToken: (process.env.WHATSAPP_VERIFY_TOKEN || 'ai-agency-verify').trim(),
  };
}

export function getPublicSettings() {
  const cfg = getConfig();
  return {
    hasGeminiKey: Boolean(cfg.geminiApiKey),
    geminiKeyMasked: maskSecret(cfg.geminiApiKey),
    geminiModel: cfg.geminiModel,
    maxRpm: cfg.maxRpm,
    publicBaseUrl: cfg.publicBaseUrl,
    hasPlacesKey: Boolean(cfg.googlePlacesApiKey),
    placesKeyMasked: maskSecret(cfg.googlePlacesApiKey),
    hasNetlifyToken: Boolean(cfg.netlifyAuthToken),
    netlifyTokenMasked: maskSecret(cfg.netlifyAuthToken),
    hasWhatsappToken: Boolean(cfg.whatsappToken),
    whatsappTokenMasked: maskSecret(cfg.whatsappToken),
    whatsappPhoneNumberId: cfg.whatsappPhoneNumberId,
    whatsappVerifyToken: cfg.whatsappVerifyToken,
  };
}

/**
 * Safely writes updated keys to backend/.env while preserving existing keys/comments
 * and immediately reloading process.env without leaking secrets.
 */
export function updateEnvSettings(updates = {}) {
  const keyMap = {
    geminiApiKey: 'GEMINI_API_KEY',
    googlePlacesApiKey: 'GOOGLE_PLACES_API_KEY',
    publicBaseUrl: 'PUBLIC_BASE_URL',
    netlifyAuthToken: 'NETLIFY_AUTH_TOKEN',
    whatsappToken: 'WHATSAPP_TOKEN',
    whatsappPhoneNumberId: 'WHATSAPP_PHONE_NUMBER_ID',
    whatsappVerifyToken: 'WHATSAPP_VERIFY_TOKEN',
    maxRpm: 'GEMINI_MAX_RPM',
    geminiModel: 'GEMINI_MODEL',
  };

  let existingContent = '';
  if (fs.existsSync(ENV_PATH)) {
    existingContent = fs.readFileSync(ENV_PATH, 'utf8');
  } else {
    const examplePath = path.join(BACKEND_ROOT, '.env.example');
    if (fs.existsSync(examplePath)) {
      existingContent = fs.readFileSync(examplePath, 'utf8');
    }
  }

  const lines = existingContent ? existingContent.split(/\r?\n/) : [];
  const nextPairs = new Map();

  for (const [field, envVar] of Object.entries(keyMap)) {
    if (updates[field] === undefined) continue;
    let clean = sanitizeEnvValue(updates[field]);
    if (clean.includes('••••')) continue;
    if (field === 'maxRpm') {
      const n = Number.parseInt(clean, 10);
      clean = String(Number.isFinite(n) ? Math.min(Math.max(n, 1), 60) : 10);
    }
    if (field === 'geminiModel') {
      clean = normalizeModel(clean);
    }
    if (field === 'publicBaseUrl') {
      clean = clean.replace(/\/+$/, '');
    }
    nextPairs.set(envVar, clean);
    process.env[envVar] = clean;
  }

  const updatedKeys = new Set();
  const outLines = lines.map((line) => {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=/);
    if (!match) return line;
    const envKey = match[1];
    if (!nextPairs.has(envKey)) return line;
    updatedKeys.add(envKey);
    return `${envKey}=${nextPairs.get(envKey)}`;
  });

  for (const [envKey, value] of nextPairs.entries()) {
    if (!updatedKeys.has(envKey)) {
      outLines.push(`${envKey}=${value}`);
    }
  }

  const finalBody = `${outLines.join('\n').replace(/\n+$/, '')}\n`;
  fs.writeFileSync(ENV_PATH, finalBody, 'utf8');

  return getPublicSettings();
}
