import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { api, subscribeToAgencyStream } from './api/client';
import ChatInboxTab from './components/ChatInboxTab';
import Header from './components/Header';
import LeadFinderTab from './components/LeadFinderTab';
import OrgChartTab from './components/OrgChartTab';
import SettingsModal from './components/SettingsModal';
import WebsiteStudioTab from './components/WebsiteStudioTab';

export default function App() {
  const [activeTab, setActiveTab] = useState('org');
  const [agents, setAgents] = useState([]);
  const [metrics, setMetrics] = useState({});
  const [latestCampaign, setLatestCampaign] = useState(null);
  const [logs, setLogs] = useState([]);
  const [leads, setLeads] = useState([]);
  const [selectedLeadId, setSelectedLeadId] = useState('');
  const [messages, setMessages] = useState([]);
  const [website, setWebsite] = useState(null);
  const [rateLimiter, setRateLimiter] = useState(null);
  const [settings, setSettings] = useState(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [launchingCampaign, setLaunchingCampaign] = useState(false);
  const [scouting, setScouting] = useState(false);
  const [lastScoutMeta, setLastScoutMeta] = useState(null);
  const [chatBusy, setChatBusy] = useState(false);
  const [generatingSite, setGeneratingSite] = useState(false);
  const [teaserLeadId, setTeaserLeadId] = useState('');
  const [deployingSite, setDeployingSite] = useState(false);
  const [sendingLiveLink, setSendingLiveLink] = useState(false);
  const [bannerError, setBannerError] = useState('');

  const refreshAll = useCallback(async () => {
    try {
      const [stateRes, leadsRes] = await Promise.all([
        api.getAgencyState(),
        api.listLeads(),
      ]);
      setAgents(stateRes.agents || []);
      setMetrics(stateRes.metrics || {});
      setLatestCampaign(stateRes.latestCampaign || null);
      setLogs(stateRes.logs || []);
      setRateLimiter(stateRes.rateLimiter || null);
      setSettings(stateRes.settings || null);

      const nextLeads = leadsRes.leads || [];
      setLeads(nextLeads);
      setSelectedLeadId((prev) => {
        if (prev && nextLeads.some((l) => l.id === prev)) return prev;
        return nextLeads[0]?.id || '';
      });
    } catch (err) {
      setBannerError(err.message);
    }
  }, []);

  const refreshLeadDetails = useCallback(async (leadId) => {
    if (!leadId) {
      setMessages([]);
      setWebsite(null);
      return;
    }
    try {
      const chatRes = await api.getChatThread(leadId);
      setMessages(chatRes.messages || []);
    } catch {
      setMessages([]);
    }
    try {
      const siteRes = await api.getWebsiteForLead(leadId);
      setWebsite(siteRes.website || null);
    } catch {
      setWebsite(null);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    void refreshLeadDetails(selectedLeadId);
  }, [selectedLeadId, refreshLeadDetails]);

  useEffect(() => {
    const unsubscribe = subscribeToAgencyStream({
      init: (data) => {
        if (data.agents) setAgents(data.agents);
        if (data.rateLimiter) setRateLimiter(data.rateLimiter);
      },
      agent_state: (updated) => {
        setAgents((prev) =>
          prev.map((a) => (a.role === updated.role ? updated : a)),
        );
      },
      agent_log: (entry) => {
        setLogs((prev) => [entry, ...prev].slice(0, 100));
      },
      rate_limiter: (telemetry) => {
        setRateLimiter(telemetry);
      },
      lead_update: () => {
        void api.listLeads().then((r) => setLeads(r.leads || [])).catch(() => {});
        void api.getAgencyState().then((s) => setMetrics(s.metrics || {})).catch(() => {});
      },
      message_new: (payload) => {
        if (payload?.leadId && payload.leadId === selectedLeadId) {
          void refreshLeadDetails(payload.leadId);
        }
      },
      website_new: (payload) => {
        if (payload?.leadId && payload.leadId === selectedLeadId) {
          void refreshLeadDetails(payload.leadId);
        }
      },
      campaign_new: (campaign) => {
        setLatestCampaign(campaign);
      },
    });

    return unsubscribe;
  }, [selectedLeadId, refreshLeadDetails]);

  const handleLaunchCampaign = async (body) => {
    setLaunchingCampaign(true);
    setBannerError('');
    try {
      const res = await api.launchCampaign(body);
      if (res.scoutSummary) setLastScoutMeta(res.scoutSummary);
      await refreshAll();
    } catch (err) {
      setBannerError(err.message);
    } finally {
      setLaunchingCampaign(false);
    }
  };

  const handleRunScout = async (body) => {
    setScouting(true);
    setBannerError('');
    try {
      const res = await api.runScout(body);
      setLastScoutMeta(res);
      await refreshAll();
      if (res.leads?.[0]?.id) {
        setSelectedLeadId(res.leads[0].id);
      }
    } catch (err) {
      setBannerError(err.message);
    } finally {
      setScouting(false);
    }
  };

  const handleDeleteLead = async (leadId) => {
    try {
      await api.deleteLead(leadId);
      await refreshAll();
    } catch (err) {
      setBannerError(err.message);
    }
  };

  const handleTriggerPitch = async (leadId) => {
    setChatBusy(true);
    setBannerError('');
    try {
      await api.sendOpeningPitch(leadId);
      await Promise.all([refreshLeadDetails(leadId), refreshAll()]);
    } catch (err) {
      setBannerError(err.message);
    } finally {
      setChatBusy(false);
    }
  };

  const handleSendOwnerReply = async (leadId, text) => {
    setChatBusy(true);
    setBannerError('');
    try {
      await api.sendOwnerReply(leadId, text);
      await Promise.all([refreshLeadDetails(leadId), refreshAll()]);
    } catch (err) {
      setBannerError(err.message);
    } finally {
      setChatBusy(false);
    }
  };

  const handleSimulateWebhook = async (payload) => {
    setChatBusy(true);
    setBannerError('');
    try {
      await api.simulateWebhookReply(payload);
      await Promise.all([refreshLeadDetails(selectedLeadId), refreshAll()]);
    } catch (err) {
      setBannerError(err.message);
    } finally {
      setChatBusy(false);
    }
  };

  const handleGenerateWebsite = async (leadId) => {
    setGeneratingSite(true);
    setBannerError('');
    try {
      const res = await api.generateWebsite(leadId);
      setSelectedLeadId(leadId);
      setWebsite(res.website);
      setActiveTab('studio');
      await refreshAll();
    } catch (err) {
      setBannerError(err.message);
    } finally {
      setGeneratingSite(false);
    }
  };

  const handleGenerateTeaser = async (leadId) => {
    setTeaserLeadId(leadId);
    setBannerError('');
    try {
      const res = await api.generateTeaserPreview(leadId);
      setSelectedLeadId(leadId);
      setWebsite(res.website);
      setActiveTab('chat');
      await Promise.all([refreshLeadDetails(leadId), refreshAll()]);
    } catch (err) {
      setBannerError(err.message);
    } finally {
      setTeaserLeadId('');
    }
  };

  const handleDeployLive = async (websiteId) => {
    setDeployingSite(true);
    setBannerError('');
    try {
      const res = await api.deployWebsiteLive(websiteId);
      setWebsite(res.website);
      await refreshAll();
    } catch (err) {
      setBannerError(err.message);
      if (/NETLIFY_AUTH_TOKEN/i.test(err.message)) {
        setSettingsOpen(true);
      }
    } finally {
      setDeployingSite(false);
    }
  };

  const handleSendLiveLink = async (leadId, liveUrl) => {
    setSendingLiveLink(true);
    setBannerError('');
    try {
      await api.sendLiveLinkInChat(leadId, liveUrl);
      setSelectedLeadId(leadId);
      setActiveTab('chat');
      await Promise.all([refreshLeadDetails(leadId), refreshAll()]);
    } catch (err) {
      setBannerError(err.message);
    } finally {
      setSendingLiveLink(false);
    }
  };

  const handleSaveSettings = async (body) => {
    const res = await api.saveSettings(body);
    setSettings(res.settings);
    setRateLimiter(res.rateLimiter);
  };

  return (
    <div className="min-h-screen bg-white text-[#111111] flex flex-col">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        settings={settings}
        rateLimiter={rateLimiter}
        metrics={metrics}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {bannerError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-center justify-between gap-3 text-xs font-medium text-rose-900">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{bannerError}</span>
            </div>
            <button
              onClick={() => setBannerError('')}
              className="p-1 rounded-lg hover:bg-rose-100 text-rose-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {activeTab === 'org' && (
          <OrgChartTab
            agents={agents}
            metrics={metrics}
            latestCampaign={latestCampaign}
            logs={logs}
            onLaunchCampaign={handleLaunchCampaign}
            launchingCampaign={launchingCampaign}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'leads' && (
          <LeadFinderTab
            leads={leads}
            onRunScout={handleRunScout}
            scouting={scouting}
            lastScoutMeta={lastScoutMeta}
            onOpenChat={(id) => {
              setSelectedLeadId(id);
              setActiveTab('chat');
            }}
            onOpenStudio={(id) => {
              setSelectedLeadId(id);
              setActiveTab('studio');
            }}
            onGenerateTeaser={handleGenerateTeaser}
            teaserLeadId={teaserLeadId}
            onDeleteLead={handleDeleteLead}
          />
        )}

        {activeTab === 'chat' && (
          <ChatInboxTab
            leads={leads}
            selectedLeadId={selectedLeadId}
            onSelectLead={setSelectedLeadId}
            messages={messages}
            onTriggerPitch={handleTriggerPitch}
            onGenerateTeaser={handleGenerateTeaser}
            onSendOwnerReply={handleSendOwnerReply}
            onSimulateWebhook={handleSimulateWebhook}
            onGenerateWebsite={handleGenerateWebsite}
            chatBusy={chatBusy}
            buildingSite={generatingSite}
            teaserBusy={Boolean(teaserLeadId)}
          />
        )}

        {activeTab === 'studio' && (
          <WebsiteStudioTab
            leads={leads}
            selectedLeadId={selectedLeadId}
            onSelectLead={setSelectedLeadId}
            website={website}
            onGenerateWebsite={handleGenerateWebsite}
            onDeployLive={handleDeployLive}
            onSendLiveLink={handleSendLiveLink}
            generating={generatingSite}
            deploying={deployingSite}
            sendingLiveLink={sendingLiveLink}
          />
        )}
      </main>

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
      />
    </div>
  );
}