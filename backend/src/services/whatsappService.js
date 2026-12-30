import { getConfig } from '../config/env.js';

/**
 * Dispatches an outbound WhatsApp message via Meta WhatsApp Cloud API if configured.
 * Returns { sent: boolean, mode: 'whatsapp_live' | 'simulator', externalId?: string, error?: string }.
 */
export async function sendWhatsAppTextMessage({ toPhone, body }) {
  const cfg = getConfig();
  if (!cfg.whatsappToken || !cfg.whatsappPhoneNumberId) {
    return { sent: false, mode: 'simulator' };
  }

  const cleanPhone = String(toPhone || '').replace(/\D/g, '');
  if (!cleanPhone) {
    return { sent: false, mode: 'simulator', error: 'Lead phone number missing' };
  }

  try {
    const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.whatsappPhoneNumberId)}/messages`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.whatsappToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: cleanPhone,
        type: 'text',
        text: { preview_url: false, body },
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      return {
        sent: false,
        mode: 'whatsapp_error',
        error: data?.error?.message || `HTTP ${res.status}`,
      };
    }

    return {
      sent: true,
      mode: 'whatsapp_live',
      externalId: data?.messages?.[0]?.id || '',
    };
  } catch (err) {
    return {
      sent: false,
      mode: 'whatsapp_error',
      error: err.message,
    };
  }
}

/**
 * Normalizes either an official Meta WhatsApp Cloud API webhook payload
 * OR a simplified local JSON webhook test payload ({ from, name, text }).
 */
export function parseWhatsAppWebhookPayload(payload = {}) {
  const events = [];

  // Meta Cloud API nested entry format
  if (Array.isArray(payload.entry)) {
    for (const entry of payload.entry) {
      for (const change of entry.changes || []) {
        const value = change?.value || {};
        const contacts = value.contacts || [];
        const contactMap = new Map(
          contacts.map((c) => [c.wa_id, c.profile?.name || 'WhatsApp Business Lead']),
        );

        for (const msg of value.messages || []) {
          if (msg.type === 'text' && msg.text?.body) {
            events.push({
              from: msg.from,
              senderName: contactMap.get(msg.from) || 'WhatsApp Lead',
              text: msg.text.body,
              messageId: msg.id,
            });
          }
        }
      }
    }
    return events;
  }

  // Simplified test webhook format for local simulation / curl verification
  if (payload.from && payload.text) {
    events.push({
      from: String(payload.from),
      senderName: payload.name || 'Business Owner',
      text: String(payload.text),
      messageId: payload.messageId || `sim_${Date.now()}`,
    });
  }

  return events;
}
