import crypto from 'node:crypto';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { getPaths } from '../config/env.js';

function nowIso() {
  return new Date().toISOString();
}

function safeParseJson(str, fallback = null) {
  if (!str) return fallback;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

/**
 * Local SQLite repository built with Node 24's native node:sqlite.
 * Method names and return shapes mirror a Supabase/Postgres adapter so swapping backends
 * only requires implementing the same interface in a sibling store module.
 */
export class SqliteStore {
  constructor(dbPath = path.join(getPaths().dataDir, 'agency.db')) {
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.migrate();
  }

  migrate() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS campaigns (
        id TEXT PRIMARY KEY,
        area TEXT NOT NULL,
        niche TEXT NOT NULL,
        goal_summary TEXT DEFAULT '',
        strategy_json TEXT DEFAULT '{}',
        status TEXT DEFAULT 'active',
        mode TEXT DEFAULT 'live',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS leads (
        id TEXT PRIMARY KEY,
        campaign_id TEXT,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        city TEXT NOT NULL,
        address TEXT NOT NULL,
        phone TEXT DEFAULT '',
        rating REAL DEFAULT 0,
        review_count INTEGER DEFAULT 0,
        website_status TEXT NOT NULL,
        source_url TEXT DEFAULT '',
        google_place_id TEXT DEFAULT '',
        pipeline_stage TEXT DEFAULT 'discovered',
        requirements_json TEXT DEFAULT '{}',
        requirements_score INTEGER DEFAULT 0,
        interaction_id TEXT DEFAULT '',
        notes TEXT DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        lead_id TEXT NOT NULL,
        sender TEXT NOT NULL,
        direction TEXT NOT NULL,
        channel TEXT DEFAULT 'simulator',
        body TEXT NOT NULL,
        qa_approved INTEGER DEFAULT 1,
        qa_score INTEGER DEFAULT 100,
        qa_notes TEXT DEFAULT '',
        original_draft TEXT DEFAULT '',
        interaction_id TEXT DEFAULT '',
        created_at TEXT NOT NULL,
        FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS websites (
        id TEXT PRIMARY KEY,
        lead_id TEXT NOT NULL,
        business_name TEXT NOT NULL,
        spec_json TEXT NOT NULL,
        files_json TEXT NOT NULL,
        preview_html TEXT NOT NULL,
        qa_score INTEGER DEFAULT 90,
        qa_notes TEXT DEFAULT '',
        qa_checks_json TEXT DEFAULT '[]',
        qa_passed INTEGER DEFAULT 1,
        mode TEXT DEFAULT 'live',
        is_teaser INTEGER DEFAULT 0,
        deployed_url TEXT DEFAULT '',
        netlify_site_id TEXT DEFAULT '',
        netlify_deploy_id TEXT DEFAULT '',
        deployed_at TEXT DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS agent_logs (
        id TEXT PRIMARY KEY,
        agent_role TEXT NOT NULL,
        status TEXT NOT NULL,
        action TEXT NOT NULL,
        detail TEXT DEFAULT '',
        mode TEXT DEFAULT 'system',
        lead_id TEXT DEFAULT '',
        campaign_id TEXT DEFAULT '',
        created_at TEXT NOT NULL
      );
    `);

    this.ensureColumn('websites', 'is_teaser', 'INTEGER DEFAULT 0');
    this.ensureColumn('websites', 'deployed_url', "TEXT DEFAULT ''");
    this.ensureColumn('websites', 'netlify_site_id', "TEXT DEFAULT ''");
    this.ensureColumn('websites', 'netlify_deploy_id', "TEXT DEFAULT ''");
    this.ensureColumn('websites', 'deployed_at', "TEXT DEFAULT ''");
  }

  ensureColumn(table, column, definition) {
    const cols = this.db.prepare(`PRAGMA table_info(${table})`).all();
    if (!cols.some((c) => c.name === column)) {
      this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
    }
  }

  // --- Campaigns ---
  createCampaign({ area, niche, goalSummary = '', strategy = {}, mode = 'live' }) {
    const id = crypto.randomUUID();
    const ts = nowIso();
    this.db
      .prepare(
        `INSERT INTO campaigns (id, area, niche, goal_summary, strategy_json, status, mode, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?)`,
      )
      .run(id, area, niche, goalSummary, JSON.stringify(strategy), mode, ts, ts);
    return this.getCampaign(id);
  }

  getCampaign(id) {
    const row = this.db.prepare('SELECT * FROM campaigns WHERE id = ?').get(id);
    return row ? this.mapCampaign(row) : null;
  }

  getLatestCampaign() {
    const row = this.db
      .prepare('SELECT * FROM campaigns ORDER BY created_at DESC LIMIT 1')
      .get();
    return row ? this.mapCampaign(row) : null;
  }

  listCampaigns() {
    const rows = this.db
      .prepare('SELECT * FROM campaigns ORDER BY created_at DESC LIMIT 20')
      .all();
    return rows.map((r) => this.mapCampaign(r));
  }

  mapCampaign(row) {
    return {
      id: row.id,
      area: row.area,
      niche: row.niche,
      goalSummary: row.goal_summary,
      strategy: safeParseJson(row.strategy_json, {}),
      status: row.status,
      mode: row.mode,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  // --- Leads ---
  upsertLeads(items = []) {
    const inserted = [];
    const ts = nowIso();

    const findByPlaceOrName = this.db.prepare(
      `SELECT id FROM leads WHERE (google_place_id != '' AND google_place_id = ?) OR (LOWER(name) = LOWER(?) AND LOWER(city) = LOWER(?)) LIMIT 1`,
    );
    const insertStmt = this.db.prepare(
      `INSERT INTO leads (
         id, campaign_id, name, category, city, address, phone, rating, review_count,
         website_status, source_url, google_place_id, pipeline_stage,
         requirements_json, requirements_score, interaction_id, notes, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'discovered', '{}', 0, '', ?, ?, ?)`,
    );

    for (const item of items) {
      const existing = findByPlaceOrName.get(
        item.googlePlaceId || '',
        item.name,
        item.city,
      );
      if (existing) {
        inserted.push(this.getLead(existing.id));
        continue;
      }

      const id = crypto.randomUUID();
      insertStmt.run(
        id,
        item.campaignId || null,
        item.name,
        item.category,
        item.city,
        item.address,
        item.phone || '',
        Number(item.rating || 0),
        Number(item.reviewCount || 0),
        item.websiteStatus || 'NO_WEBSITE',
        item.sourceUrl || '',
        item.googlePlaceId || '',
        item.notes || '',
        ts,
        ts,
      );
      inserted.push(this.getLead(id));
    }

    return inserted;
  }

  listLeads({ search = '', category = '', stage = '' } = {}) {
    const clauses = [];
    const params = [];

    if (search) {
      clauses.push('(LOWER(name) LIKE ? OR LOWER(city) LIKE ? OR LOWER(address) LIKE ?)');
      const q = `%${search.toLowerCase()}%`;
      params.push(q, q, q);
    }
    if (category && category !== 'all') {
      clauses.push('LOWER(category) LIKE ?');
      params.push(`%${category.toLowerCase()}%`);
    }
    if (stage && stage !== 'all') {
      clauses.push('pipeline_stage = ?');
      params.push(stage);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = this.db
      .prepare(`SELECT * FROM leads ${where} ORDER BY updated_at DESC, created_at DESC`)
      .all(...params);

    return rows.map((r) => this.mapLeadWithStats(r));
  }

  getLead(id) {
    const row = this.db.prepare('SELECT * FROM leads WHERE id = ?').get(id);
    return row ? this.mapLeadWithStats(row) : null;
  }

  findLeadByPhone(phone) {
    const digits = String(phone || '').replace(/\D/g, '');
    if (!digits) return null;
    const rows = this.db.prepare('SELECT * FROM leads').all();
    const tail = digits.slice(-10);
    const match = rows.find((r) => String(r.phone || '').replace(/\D/g, '').endsWith(tail));
    return match ? this.mapLeadWithStats(match) : null;
  }

  updateLead(id, patch = {}) {
    const current = this.getLead(id);
    if (!current) return null;

    const ts = nowIso();
    const fields = {
      pipeline_stage: patch.pipelineStage ?? current.pipelineStage,
      requirements_json:
        patch.requirements !== undefined
          ? JSON.stringify(patch.requirements)
          : JSON.stringify(current.requirements),
      requirements_score:
        patch.requirementsScore !== undefined
          ? Number(patch.requirementsScore)
          : current.requirementsScore,
      interaction_id: patch.interactionId ?? current.interactionId,
      notes: patch.notes ?? current.notes,
      updated_at: ts,
    };

    this.db
      .prepare(
        `UPDATE leads
         SET pipeline_stage = ?, requirements_json = ?, requirements_score = ?,
             interaction_id = ?, notes = ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(
        fields.pipeline_stage,
        fields.requirements_json,
        fields.requirements_score,
        fields.interaction_id,
        fields.notes,
        fields.updated_at,
        id,
      );

    return this.getLead(id);
  }

  deleteLead(id) {
    this.db.prepare('DELETE FROM leads WHERE id = ?').run(id);
    return { deleted: true, id };
  }

  mapLeadWithStats(row) {
    const lastMsg = this.db
      .prepare(
        'SELECT body, sender, direction, created_at FROM messages WHERE lead_id = ? ORDER BY created_at DESC LIMIT 1',
      )
      .get(row.id);
    const msgCountRow = this.db
      .prepare('SELECT COUNT(*) AS cnt FROM messages WHERE lead_id = ?')
      .get(row.id);
    const websiteRow = this.db
      .prepare('SELECT id, qa_score, qa_passed, is_teaser, deployed_url, created_at FROM websites WHERE lead_id = ? ORDER BY created_at DESC LIMIT 1')
      .get(row.id);

    return {
      id: row.id,
      campaignId: row.campaign_id,
      name: row.name,
      category: row.category,
      city: row.city,
      address: row.address,
      phone: row.phone,
      rating: row.rating,
      reviewCount: row.review_count,
      websiteStatus: row.website_status,
      sourceUrl: row.source_url,
      googlePlaceId: row.google_place_id,
      pipelineStage: row.pipeline_stage,
      requirements: safeParseJson(row.requirements_json, {}),
      requirementsScore: row.requirements_score,
      interactionId: row.interaction_id,
      notes: row.notes,
      messageCount: msgCountRow?.cnt || 0,
      lastMessage: lastMsg
        ? {
            body: lastMsg.body,
            sender: lastMsg.sender,
            direction: lastMsg.direction,
            createdAt: lastMsg.created_at,
          }
        : null,
      latestWebsite: websiteRow
        ? {
            id: websiteRow.id,
            qaScore: websiteRow.qa_score,
            qaPassed: Boolean(websiteRow.qa_passed),
            isTeaser: Boolean(websiteRow.is_teaser),
            deployedUrl: websiteRow.deployed_url || '',
            createdAt: websiteRow.created_at,
          }
        : null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  // --- Messages ---
  addMessage({
    leadId,
    sender,
    direction,
    channel = 'simulator',
    body,
    qaApproved = true,
    qaScore = 100,
    qaNotes = '',
    originalDraft = '',
    interactionId = '',
  }) {
    const id = crypto.randomUUID();
    const ts = nowIso();
    this.db
      .prepare(
        `INSERT INTO messages (
          id, lead_id, sender, direction, channel, body,
          qa_approved, qa_score, qa_notes, original_draft, interaction_id, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        leadId,
        sender,
        direction,
        channel,
        body,
        qaApproved ? 1 : 0,
        Number(qaScore),
        qaNotes,
        originalDraft,
        interactionId,
        ts,
      );

    this.db.prepare('UPDATE leads SET updated_at = ? WHERE id = ?').run(ts, leadId);
    return this.getMessage(id);
  }

  getMessage(id) {
    const r = this.db.prepare('SELECT * FROM messages WHERE id = ?').get(id);
    return r ? this.mapMessage(r) : null;
  }

  listMessages(leadId) {
    const rows = this.db
      .prepare('SELECT * FROM messages WHERE lead_id = ? ORDER BY created_at ASC')
      .all(leadId);
    return rows.map((r) => this.mapMessage(r));
  }

  mapMessage(r) {
    return {
      id: r.id,
      leadId: r.lead_id,
      sender: r.sender,
      direction: r.direction,
      channel: r.channel,
      body: r.body,
      qaApproved: Boolean(r.qa_approved),
      qaScore: r.qa_score,
      qaNotes: r.qa_notes,
      originalDraft: r.original_draft,
      interactionId: r.interaction_id,
      createdAt: r.created_at,
    };
  }

  // --- Websites ---
  saveWebsite({
    leadId,
    businessName,
    spec,
    files,
    previewHtml,
    qaScore = 90,
    qaNotes = '',
    qaChecks = [],
    qaPassed = true,
    mode = 'live',
    isTeaser = false,
  }) {
    const id = crypto.randomUUID();
    const ts = nowIso();
    this.db
      .prepare(
        `INSERT INTO websites (
          id, lead_id, business_name, spec_json, files_json, preview_html,
          qa_score, qa_notes, qa_checks_json, qa_passed, mode, is_teaser, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        leadId,
        businessName,
        JSON.stringify(spec),
        JSON.stringify(files),
        previewHtml,
        Number(qaScore),
        qaNotes,
        JSON.stringify(qaChecks),
        qaPassed ? 1 : 0,
        mode,
        isTeaser ? 1 : 0,
        ts,
        ts,
      );

    if (!isTeaser) {
      this.updateLead(leadId, { pipelineStage: 'website_built' });
    }
    return this.getWebsite(id);
  }

  updateWebsiteDeployment(id, { deployedUrl, netlifySiteId = '', netlifyDeployId = '' }) {
    const ts = nowIso();
    this.db
      .prepare(
        `UPDATE websites
         SET deployed_url = ?, netlify_site_id = ?, netlify_deploy_id = ?, deployed_at = ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(deployedUrl || '', netlifySiteId, netlifyDeployId, ts, ts, id);
    return this.getWebsite(id);
  }

  getWebsite(id) {
    const row = this.db.prepare('SELECT * FROM websites WHERE id = ?').get(id);
    return row ? this.mapWebsite(row) : null;
  }

  getLatestWebsiteForLead(leadId) {
    const row = this.db
      .prepare('SELECT * FROM websites WHERE lead_id = ? ORDER BY created_at DESC LIMIT 1')
      .get(leadId);
    return row ? this.mapWebsite(row) : null;
  }

  listWebsites() {
    const rows = this.db
      .prepare('SELECT * FROM websites ORDER BY created_at DESC LIMIT 50')
      .all();
    return rows.map((r) => this.mapWebsite(r));
  }

  mapWebsite(r) {
    return {
      id: r.id,
      leadId: r.lead_id,
      businessName: r.business_name,
      spec: safeParseJson(r.spec_json, {}),
      files: safeParseJson(r.files_json, {}),
      previewHtml: r.preview_html,
      qaScore: r.qa_score,
      qaNotes: r.qa_notes,
      qaChecks: safeParseJson(r.qa_checks_json, []),
      qaPassed: Boolean(r.qa_passed),
      mode: r.mode,
      isTeaser: Boolean(r.is_teaser),
      deployedUrl: r.deployed_url || '',
      netlifySiteId: r.netlify_site_id || '',
      netlifyDeployId: r.netlify_deploy_id || '',
      deployedAt: r.deployed_at || '',
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }

  // --- Agent Logs ---
  addAgentLog({
    agentRole,
    status,
    action,
    detail = '',
    mode = 'system',
    leadId = '',
    campaignId = '',
  }) {
    const id = crypto.randomUUID();
    const ts = nowIso();
    this.db
      .prepare(
        `INSERT INTO agent_logs (id, agent_role, status, action, detail, mode, lead_id, campaign_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, agentRole, status, action, detail, mode, leadId, campaignId, ts);

    return {
      id,
      agentRole,
      status,
      action,
      detail,
      mode,
      leadId,
      campaignId,
      createdAt: ts,
    };
  }

  listAgentLogs(limit = 80) {
    const rows = this.db
      .prepare('SELECT * FROM agent_logs ORDER BY created_at DESC LIMIT ?')
      .all(Number(limit));
    return rows.map((r) => ({
      id: r.id,
      agentRole: r.agent_role,
      status: r.status,
      action: r.action,
      detail: r.detail,
      mode: r.mode,
      leadId: r.lead_id,
      campaignId: r.campaign_id,
      createdAt: r.created_at,
    }));
  }

  // --- Metrics ---
  getDashboardMetrics() {
    const totalLeads = this.db.prepare('SELECT COUNT(*) AS cnt FROM leads').get().cnt;
    const pitchedLeads = this.db
      .prepare("SELECT COUNT(*) AS cnt FROM leads WHERE pipeline_stage != 'discovered'")
      .get().cnt;
    const qualifiedLeads = this.db
      .prepare(
        "SELECT COUNT(*) AS cnt FROM leads WHERE pipeline_stage IN ('requirements_ready', 'website_built')",
      )
      .get().cnt;
    const websitesBuilt = this.db.prepare('SELECT COUNT(*) AS cnt FROM websites').get().cnt;
    const totalMessages = this.db.prepare('SELECT COUNT(*) AS cnt FROM messages').get().cnt;
    const avgQaRow = this.db
      .prepare("SELECT AVG(qa_score) AS avg_qa FROM messages WHERE direction = 'outbound'")
      .get();

    return {
      totalLeads,
      pitchedLeads,
      qualifiedLeads,
      websitesBuilt,
      totalMessages,
      avgHinglishQaScore: avgQaRow?.avg_qa ? Math.round(avgQaRow.avg_qa) : 100,
    };
  }
}
