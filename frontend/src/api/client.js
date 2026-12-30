async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }

  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }

  return data;
}

export const api = {
  getAgencyState: () => request('/api/agency/state'),
  launchCampaign: (body) =>
    request('/api/agency/campaign', { method: 'POST', body: JSON.stringify(body) }),

  listLeads: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.category) qs.set('category', params.category);
    if (params.stage) qs.set('stage', params.stage);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/api/leads${suffix}`);
  },
  runScout: (body) =>
    request('/api/leads/scout', { method: 'POST', body: JSON.stringify(body) }),
  deleteLead: (id) => request(`/api/leads/${id}`, { method: 'DELETE' }),

  getChatThread: (leadId) => request(`/api/chat/${leadId}`),
  sendOpeningPitch: (leadId, channel = 'simulator') =>
    request(`/api/chat/${leadId}/pitch`, {
      method: 'POST',
      body: JSON.stringify({ channel }),
    }),
  sendOwnerReply: (leadId, text, channel = 'simulator') =>
    request(`/api/chat/${leadId}/reply`, {
      method: 'POST',
      body: JSON.stringify({ text, channel }),
    }),
  sendLiveLinkInChat: (leadId, liveUrl, channel = 'simulator') =>
    request(`/api/chat/${leadId}/send-live-link`, {
      method: 'POST',
      body: JSON.stringify({ liveUrl, channel }),
    }),

  simulateWebhookReply: (body) =>
    request('/api/webhook/whatsapp', { method: 'POST', body: JSON.stringify(body) }),

  listWebsites: () => request('/api/websites'),
  getWebsiteForLead: (leadId) => request(`/api/websites/lead/${leadId}`),
  generateTeaserPreview: (leadId, body = { sendPitch: true, channel: 'simulator' }) =>
    request(`/api/websites/teaser/${leadId}`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  generateWebsite: (leadId) =>
    request(`/api/websites/generate/${leadId}`, { method: 'POST' }),
  deployWebsiteLive: (websiteId) =>
    request(`/api/websites/${websiteId}/deploy`, { method: 'POST' }),

  getSettings: () => request('/api/settings'),
  saveSettings: (body) =>
    request('/api/settings', { method: 'POST', body: JSON.stringify(body) }),
};

export function subscribeToAgencyStream(handlers = {}) {
  const es = new EventSource('/api/agency/stream');
  const eventTypes = [
    'init',
    'agent_state',
    'agent_log',
    'rate_limiter',
    'lead_update',
    'message_new',
    'website_new',
    'campaign_new',
  ];

  for (const evt of eventTypes) {
    es.addEventListener(evt, (e) => {
      try {
        const parsed = JSON.parse(e.data);
        handlers[evt]?.(parsed);
      } catch {
        // Ignore malformed event frame
      }
    });
  }

  return () => es.close();
}
