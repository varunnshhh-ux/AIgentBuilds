import { db } from '../db/database.js';
import { rateLimiter } from '../gemini/client.js';

const INITIAL_AGENTS = {
  ceo: {
    role: 'ceo',
    title: 'CEO Agent',
    subtitle: 'Campaign Strategist',
    level: 1,
    reportsTo: null,
    status: 'idle',
    currentTask: 'Awaiting target market & niche directive',
    lastOutput: '',
    mode: 'ready',
    updatedAt: new Date().toISOString(),
  },
  manager: {
    role: 'manager',
    title: 'Manager Agent',
    subtitle: 'Operations & QA Gatekeeper',
    level: 2,
    reportsTo: 'ceo',
    status: 'idle',
    currentTask: 'Monitoring delegation queue & Hinglish/Code QA',
    lastOutput: '',
    mode: 'ready',
    updatedAt: new Date().toISOString(),
  },
  scout: {
    role: 'scout',
    title: 'Scout Agent',
    subtitle: 'Lead Discovery & Filtering',
    level: 3,
    reportsTo: 'manager',
    status: 'idle',
    currentTask: 'Ready to scan local businesses without websites',
    lastOutput: '',
    mode: 'ready',
    updatedAt: new Date().toISOString(),
  },
  closer: {
    role: 'closer',
    title: 'Closer Agent',
    subtitle: 'Hinglish Sales & Requirements',
    level: 3,
    reportsTo: 'manager',
    status: 'idle',
    currentTask: 'Ready for WhatsApp-style outreach & requirement gathering',
    lastOutput: '',
    mode: 'ready',
    updatedAt: new Date().toISOString(),
  },
  builder: {
    role: 'builder',
    title: 'Web Builder Agent',
    subtitle: 'Spec Extractor & Code Generator',
    level: 3,
    reportsTo: 'manager',
    status: 'idle',
    currentTask: 'Ready to compile client chats into live websites',
    lastOutput: '',
    mode: 'ready',
    updatedAt: new Date().toISOString(),
  },
};

class AgencyOrchestrator {
  constructor() {
    this.agents = structuredClone(INITIAL_AGENTS);
    this.sseClients = new Set();

    rateLimiter.setTelemetryListener((telemetry) => {
      this.broadcast('rate_limiter', telemetry);
    });
  }

  getAgentsSnapshot() {
    return Object.values(this.agents);
  }

  addSseClient(res) {
    this.sseClients.add(res);
  }

  removeSseClient(res) {
    this.sseClients.delete(res);
  }

  broadcast(event, data) {
    if (this.sseClients.size === 0) return;
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of this.sseClients) {
      try {
        res.write(payload);
      } catch {
        this.sseClients.delete(res);
      }
    }
  }

  setAgentState(role, patch = {}) {
    if (!this.agents[role]) return null;
    this.agents[role] = {
      ...this.agents[role],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.broadcast('agent_state', this.agents[role]);
    return this.agents[role];
  }

  async log(agentRole, status, action, detail = '', opts = {}) {
    const entry = await db.addAgentLog({
      agentRole,
      status,
      action,
      detail,
      mode: opts.mode || 'system',
      leadId: opts.leadId || '',
      campaignId: opts.campaignId || '',
    });
    this.broadcast('agent_log', entry);
    return entry;
  }

  emitDataUpdate(type, payload) {
    this.broadcast(type, payload);
  }
}

export const orchestrator = new AgencyOrchestrator();
