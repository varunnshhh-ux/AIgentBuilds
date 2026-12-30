import { SqliteStore } from './sqliteStore.js';

/**
 * Repository abstraction structured for seamless SQLite <-> Supabase swapping.
 * To swap to Supabase later, export a SupabaseStore implementing the same async methods
 * and select it here via process.env.DB_PROVIDER === 'supabase'.
 */
class AgencyDatabase {
  constructor(store) {
    this.store = store;
  }

  async createCampaign(data) {
    return this.store.createCampaign(data);
  }
  async getCampaign(id) {
    return this.store.getCampaign(id);
  }
  async getLatestCampaign() {
    return this.store.getLatestCampaign();
  }
  async listCampaigns() {
    return this.store.listCampaigns();
  }

  async upsertLeads(items) {
    return this.store.upsertLeads(items);
  }
  async listLeads(filters) {
    return this.store.listLeads(filters);
  }
  async getLead(id) {
    return this.store.getLead(id);
  }
  async findLeadByPhone(phone) {
    return this.store.findLeadByPhone(phone);
  }
  async updateLead(id, patch) {
    return this.store.updateLead(id, patch);
  }
  async deleteLead(id) {
    return this.store.deleteLead(id);
  }

  async addMessage(msg) {
    return this.store.addMessage(msg);
  }
  async listMessages(leadId) {
    return this.store.listMessages(leadId);
  }

  async saveWebsite(site) {
    return this.store.saveWebsite(site);
  }
  async updateWebsiteDeployment(id, patch) {
    return this.store.updateWebsiteDeployment(id, patch);
  }
  async getWebsite(id) {
    return this.store.getWebsite(id);
  }
  async getLatestWebsiteForLead(leadId) {
    return this.store.getLatestWebsiteForLead(leadId);
  }
  async listWebsites() {
    return this.store.listWebsites();
  }

  async addAgentLog(entry) {
    return this.store.addAgentLog(entry);
  }
  async listAgentLogs(limit) {
    return this.store.listAgentLogs(limit);
  }

  async getDashboardMetrics() {
    return this.store.getDashboardMetrics();
  }
}

export const db = new AgencyDatabase(new SqliteStore());
