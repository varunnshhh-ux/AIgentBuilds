import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  MessageSquare,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wand2,
  Webhook,
} from 'lucide-react';

const OWNER_QUICK_REPLIES = [
  {
    label: 'Price Objection',
    text: 'Bhaiya kitne paise lagenge? Abhi naya business hai, budget thoda tight hai.',
  },
  {
    label: 'Instagram Already Hai',
    text: 'Humara Instagram aur Google Maps already chal raha hai, alag se website ki kya zaroorat hai?',
  },
  {
    label: 'Share Requirements (Cafe)',
    text: 'Haan free preview dikhao! Dark-gold theme rakhna, Signature Coffee ₹220, Wood-Fired Pizza ₹390 aur Table Booking / WhatsApp order CTA lagana.',
  },
  {
    label: 'Confirm Hours & CTA',
    text: 'Thik hai bana do! Timings 10 AM se 11 PM hai, aur isi WhatsApp number pe direct booking button lagana. Photos ambience wale rakhna.',
  },
];

function renderMessageWithLinks(text, isOutbound) {
  const parts = String(text || '').split(/(https?:\/\/[^\s]+)/g);
  return parts.map((part, idx) => {
    if (/^https?:\/\//i.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className={`underline underline-offset-2 font-medium break-all ${
            isOutbound ? 'text-white decoration-white/70 hover:decoration-white' : 'text-black decoration-black/60'
          }`}
        >
          {part}
        </a>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export default function ChatInboxTab({
  leads,
  selectedLeadId,
  onSelectLead,
  messages,
  onTriggerPitch,
  onGenerateTeaser,
  onSendOwnerReply,
  onSimulateWebhook,
  onGenerateWebsite,
  chatBusy,
  buildingSite,
  teaserBusy,
}) {
  const [search, setSearch] = useState('');
  const [ownerInput, setOwnerInput] = useState('');
  const [showWebhookBox, setShowWebhookBox] = useState(false);
  const [expandedQaId, setExpandedQaId] = useState(null);
  const bottomRef = useRef(null);

  const selectedLead = (leads || []).find((l) => l.id === selectedLeadId) || leads?.[0] || null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages?.length, selectedLead?.id]);

  const filteredLeads = (leads || []).filter((l) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return l.name.toLowerCase().includes(q) || l.city.toLowerCase().includes(q);
  });

  const handleSendReply = (e) => {
    e.preventDefault();
    if (!selectedLead || !ownerInput.trim() || chatBusy) return;
    onSendOwnerReply(selectedLead.id, ownerInput.trim());
    setOwnerInput('');
  };

  const reqs = selectedLead?.requirements || {};
  const pillars = [
    { label: 'Theme', done: Boolean(reqs.theme) },
    { label: 'Pages', done: Boolean(reqs.pages) },
    { label: 'Offerings', done: Boolean(reqs.offerings) },
    { label: 'WhatsApp CTA', done: Boolean(reqs.contactWhatsapp || selectedLead?.phone) },
    { label: 'Photos/Agree', done: Boolean(reqs.photoNotes || reqs.clientAgreed) },
  ];
  const score = selectedLead?.requirementsScore || 0;

  return (
    <div className="grid lg:grid-cols-12 gap-4 h-[calc(100vh-190px)] min-h-[620px]">
      {/* Left Sidebar: High-Contrast Lead Inbox */}
      <div className="lg:col-span-4 rounded-xl border border-[#E5E5E5] bg-white flex flex-col overflow-hidden">
        <div className="p-3.5 border-b border-[#E5E5E5] space-y-2.5 bg-[#FAFAFA]">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-black tracking-tight">
              WhatsApp Sales Inbox
            </h2>
            <span className="text-[11px] font-mono text-[#545454]">
              {filteredLeads.length} leads
            </span>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#767676] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search business or city..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-white border border-[#E5E5E5] focus:border-black text-xs text-black outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#E5E5E5]">
          {filteredLeads.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#545454]">
              Run the Scout Agent in Lead Finder first to populate your sales inbox.
            </div>
          ) : (
            filteredLeads.map((lead) => {
              const active = selectedLead?.id === lead.id;
              const isReady = ['requirements_ready', 'website_built'].includes(lead.pipelineStage);
              return (
                <button
                  key={lead.id}
                  onClick={() => onSelectLead(lead.id)}
                  className={`w-full text-left px-3.5 py-3 transition flex items-start gap-3 cursor-pointer ${
                    active
                      ? 'bg-[#F6F6F6] border-l-2 border-black'
                      : 'bg-white hover:bg-[#FAFAFA]'
                  }`}
                >
                  <div className="relative shrink-0">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold border ${
                        active
                          ? 'bg-black text-white border-black'
                          : 'bg-[#EEEEEE] text-black border-[#E5E5E5]'
                      }`}
                    >
                      {lead.name.slice(0, 2).toUpperCase()}
                    </div>
                    <span
                      className={`w-2.5 h-2.5 rounded-full border-2 border-white absolute -bottom-0.5 -right-0.5 ${
                        isReady ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                      }`}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-black truncate">
                        {lead.name}
                      </span>
                      <span className="text-[10px] font-mono font-semibold text-[#545454] shrink-0">
                        {lead.requirementsScore || 0}%
                      </span>
                    </div>
                    <div className="text-[11px] text-[#545454] truncate">
                      {lead.category} &bull; {lead.city}
                    </div>
                    <div className="text-[11px] text-[#767676] truncate mt-1">
                      {lead.lastMessage?.body || 'Ready for Closer opening pitch'}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Pane: Thread & Owner Simulator */}
      <div className="lg:col-span-8 rounded-xl border border-[#E5E5E5] bg-white flex flex-col overflow-hidden">
        {!selectedLead ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-2">
            <MessageSquare className="w-8 h-8 text-[#A3A3A3]" />
            <p className="text-sm font-bold text-black">Select a business lead</p>
            <p className="text-xs text-[#545454] max-w-sm">
              Choose a lead from the sidebar to launch the Closer Agent's Hinglish pitch and simulate business owner replies.
            </p>
          </div>
        ) : (
          <>
            {/* Thread Header */}
            <div className="px-4 py-3.5 border-b border-[#E5E5E5] bg-white space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-extrabold text-black tracking-tight">
                      {selectedLead.name}
                    </h3>
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F6F6F6] text-[#111111] border border-[#E5E5E5] capitalize">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          selectedLead.pipelineStage === 'website_built' ||
                          selectedLead.pipelineStage === 'requirements_ready'
                            ? 'bg-[#10B981]'
                            : 'bg-[#F59E0B]'
                        }`}
                      />
                      {selectedLead.pipelineStage.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#545454] mt-0.5">
                    {selectedLead.category} &bull; {selectedLead.address} &bull;{' '}
                    {selectedLead.phone || 'No phone'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowWebhookBox((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F6F6F6] border border-[#E5E5E5] text-[11px] font-semibold text-[#111111] cursor-pointer"
                  >
                    <Webhook className="w-3.5 h-3.5" />
                    <span>Webhook</span>
                  </button>

                  <button
                    type="button"
                    disabled={teaserBusy || chatBusy}
                    onClick={() => onGenerateTeaser(selectedLead.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F6F6F6] hover:bg-[#EEEEEE] disabled:opacity-50 text-black border border-[#E5E5E5] font-semibold text-xs transition cursor-pointer"
                  >
                    {teaserBusy ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Creating Teaser...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Generate Teaser Preview</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={buildingSite}
                    onClick={() => onGenerateWebsite(selectedLead.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-black hover:bg-[#222222] disabled:opacity-50 text-white font-semibold text-xs transition cursor-pointer"
                  >
                    {buildingSite ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Building Site...</span>
                      </>
                    ) : (
                      <>
                        <Wand2 className="w-3.5 h-3.5" />
                        <span>Generate Client Website</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Monochrome Requirement Readiness Progress Bar + Pillars */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {pillars.map((p) => (
                      <span
                        key={p.label}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                          p.done
                            ? 'bg-black text-white border-black'
                            : 'bg-[#F6F6F6] text-[#767676] border-[#E5E5E5]'
                        }`}
                      >
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        {p.label}
                      </span>
                    ))}
                  </div>
                  <span className="text-[11px] font-mono font-bold text-black">
                    {score}% ready
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#EEEEEE] overflow-hidden">
                  <div
                    className="h-full bg-black transition-all duration-300"
                    style={{ width: `${score}%` }}
                  />
                </div>
              </div>

              {showWebhookBox && (
                <div className="rounded-lg border border-[#E5E5E5] bg-[#F6F6F6] p-3 text-[11px] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-black">
                      Meta WhatsApp Cloud API Endpoint: <code>POST /api/webhook/whatsapp</code>
                    </span>
                    <button
                      type="button"
                      disabled={chatBusy}
                      onClick={() =>
                        onSimulateWebhook({
                          from: selectedLead.phone || '+919829011223',
                          name: selectedLead.name,
                          text:
                            ownerInput.trim() ||
                            'Namaste! WhatsApp se message kar raha hu, clean minimal theme aur direct booking button wala preview dikhaiye.',
                        })
                      }
                      className="px-2.5 py-1 rounded-lg bg-black hover:bg-[#222222] text-white font-semibold cursor-pointer"
                    >
                      Test Webhook Inbound
                    </button>
                  </div>
                  <p className="text-[#545454]">
                    Supports Meta <code>hub.verify_token</code> GET challenge + Cloud API{' '}
                    <code>entry[].changes[].value.messages[]</code> payloads or direct JSON{' '}
                    <code>{`{ from, name, text }`}</code>.
                  </p>
                </div>
              )}
            </div>

            {/* Chat Message Stream */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 bg-white">
              {(messages || []).length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-4 py-8">
                  <div className="w-12 h-12 rounded-xl bg-[#F6F6F6] border border-[#E5E5E5] flex items-center justify-center">
                    <Sparkles className="w-5 h-5 text-black" />
                  </div>
                  <div className="space-y-1 max-w-md">
                    <h4 className="text-sm font-extrabold text-black tracking-tight">
                      Start Hinglish Outreach with {selectedLead.name}
                    </h4>
                    <p className="text-xs text-[#545454] leading-relaxed">
                      Closer Agent drafts a personalized Hinglish pitch tailored to their{' '}
                      {selectedLead.rating || '4.5'}★ rating and online status, verified by Manager QA before delivery.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      disabled={teaserBusy || chatBusy}
                      onClick={() => onGenerateTeaser(selectedLead.id)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#F6F6F6] hover:bg-[#EEEEEE] disabled:opacity-50 text-black border border-[#E5E5E5] font-semibold text-xs cursor-pointer"
                    >
                      {teaserBusy ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Building Teaser &amp; Pitching...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          <span>Generate Teaser Preview + Pitch</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={chatBusy || teaserBusy}
                      onClick={() => onTriggerPitch(selectedLead.id)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-black hover:bg-[#222222] disabled:opacity-50 text-white font-semibold text-xs cursor-pointer"
                    >
                      {chatBusy ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Closer + Manager QA Working...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>Trigger Closer Opening Pitch</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {messages.map((msg) => {
                    const isOutbound = msg.direction === 'outbound';
                    const isExpanded = expandedQaId === msg.id;

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isOutbound ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[85%] sm:max-w-[75%] rounded-xl px-4 py-3 text-xs sm:text-sm leading-relaxed ${
                            isOutbound
                              ? 'bg-black text-white rounded-br-sm'
                              : 'bg-[#F6F6F6] border border-[#E5E5E5] text-[#111111] rounded-bl-sm'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-4 mb-1.5">
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 ${
                                isOutbound ? 'text-white/70' : 'text-[#545454]'
                              }`}
                            >
                              {isOutbound ? (
                                <>
                                  <Sparkles className="w-3 h-3" />
                                  Closer Agent
                                </>
                              ) : (
                                <>
                                  <UserCheck className="w-3 h-3" />
                                  Owner ({msg.channel})
                                </>
                              )}
                            </span>
                            <span
                              className={`text-[10px] font-mono ${
                                isOutbound ? 'text-white/60' : 'text-[#767676]'
                              }`}
                            >
                              {new Date(msg.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>

                          <p className="whitespace-pre-wrap">
                            {renderMessageWithLinks(msg.body, isOutbound)}
                          </p>

                          {isOutbound && (
                            <div className="mt-2.5 pt-2 border-t border-white/15 flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => setExpandedQaId(isExpanded ? null : msg.id)}
                                className="inline-flex items-center gap-1.5 text-[10px] font-mono text-white/85 hover:text-white cursor-pointer"
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                                <ShieldCheck className="w-3 h-3" />
                                <span>Manager QA {msg.qaScore}/100</span>
                              </button>
                            </div>
                          )}

                          {isOutbound && isExpanded && (
                            <div className="mt-2 p-2.5 rounded-lg bg-white/10 text-[11px] text-white/90 space-y-1">
                              <div>
                                <strong>QA Notes:</strong>{' '}
                                {msg.qaNotes || 'Natural Indian Hinglish verified'}
                              </div>
                              {msg.originalDraft && (
                                <div className="text-white/75">
                                  <strong>Pre-QA Draft:</strong> {msg.originalDraft}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={bottomRef} />
                </>
              )}
            </div>

            {/* Owner Reply Simulator Footer */}
            <div className="p-3.5 border-t border-[#E5E5E5] bg-[#FAFAFA] space-y-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#545454] shrink-0 mr-1">
                  Simulate Owner:
                </span>
                {OWNER_QUICK_REPLIES.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={chatBusy}
                    onClick={() => onSendOwnerReply(selectedLead.id, preset.text)}
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#EEEEEE] border border-[#E5E5E5] text-[11px] font-medium text-[#111111] whitespace-nowrap transition cursor-pointer disabled:opacity-50"
                  >
                    {preset.label}
                  </button>
                ))}
                {messages.length > 0 && (
                  <button
                    type="button"
                    disabled={chatBusy}
                    onClick={() => onTriggerPitch(selectedLead.id)}
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#EEEEEE] border border-black text-[11px] font-semibold text-black whitespace-nowrap cursor-pointer"
                  >
                    + Re-Pitch
                  </button>
                )}
              </div>

              <form onSubmit={handleSendReply} className="flex items-center gap-2">
                <input
                  type="text"
                  value={ownerInput}
                  onChange={(e) => setOwnerInput(e.target.value)}
                  disabled={chatBusy}
                  placeholder={`Reply as ${selectedLead.name} owner in Hinglish/English...`}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-white border border-[#E5E5E5] focus:border-black outline-none text-xs sm:text-sm text-black placeholder:text-[#767676]"
                />
                <button
                  type="submit"
                  disabled={chatBusy || !ownerInput.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-black hover:bg-[#222222] disabled:opacity-40 text-white font-semibold text-xs sm:text-sm transition cursor-pointer"
                >
                  {chatBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>Send</span>
                </button>
              </form>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
