import { useState } from 'react';
import {
  ArrowDown,
  Briefcase,
  Code2,
  Compass,
  Crown,
  Loader2,
  MessageCircle,
  Play,
  ShieldCheck,
  Terminal,
} from 'lucide-react';

const AGENT_ICONS = {
  ceo: Crown,
  manager: ShieldCheck,
  scout: Compass,
  closer: MessageCircle,
  builder: Code2,
};

const PRESETS = [
  { area: 'Jaipur', niche: 'Cafes, Gyms, and Real Estate offices' },
  { area: 'Indiranagar, Bengaluru', niche: 'Specialty Cafes and Dental Clinics' },
  { area: 'Bandra, Mumbai', niche: 'Boutique Salons and Fitness Studios' },
];

function getStatusDotColor(status) {
  if (status === 'error') return 'bg-[#EF4444]';
  if (['thinking', 'working', 'reviewing'].includes(status)) return 'bg-[#F59E0B] animate-pulse';
  return 'bg-[#10B981]';
}

function AgentNode({ agent }) {
  const Icon = AGENT_ICONS[agent.role] || ShieldCheck;
  const dotClass = getStatusDotColor(agent.status);

  return (
    <div className="rounded-xl border border-[#E5E5E5] bg-white p-4 transition-colors hover:border-[#D4D4D4]">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#F6F6F6] border border-[#E5E5E5] flex items-center justify-center text-black">
            <Icon className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-black leading-tight">{agent.title}</h3>
            <p className="text-[11px] text-[#545454]">{agent.subtitle}</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F6F6F6] text-[#111111] border border-[#E5E5E5]">
          <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
          <span className="capitalize">{agent.status === 'idle' ? 'ready' : agent.status}</span>
        </span>
      </div>

      <p className="text-xs text-[#111111] leading-relaxed min-h-[2.25rem]">
        {agent.currentTask}
      </p>

      {agent.lastOutput && (
        <div className="mt-2.5 pt-2.5 border-t border-[#E5E5E5] text-[11px] text-[#545454] line-clamp-2">
          {agent.lastOutput}
        </div>
      )}
    </div>
  );
}

export default function OrgChartTab({
  agents,
  metrics,
  latestCampaign,
  logs,
  onLaunchCampaign,
  launchingCampaign,
  onNavigateTab,
}) {
  const [area, setArea] = useState(latestCampaign?.area || 'Jaipur');
  const [niche, setNiche] = useState(
    latestCampaign?.niche || 'Cafes, Gyms, and Real Estate offices',
  );
  const [autoScout, setAutoScout] = useState(true);
  const [logFilter, setLogFilter] = useState('all');

  const byRole = Object.fromEntries((agents || []).map((a) => [a.role, a]));
  const filteredLogs = (logs || []).filter(
    (l) => logFilter === 'all' || l.agentRole === logFilter,
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!area.trim() || !niche.trim()) return;
    onLaunchCampaign({ area: area.trim(), niche: niche.trim(), autoScout });
  };

  return (
    <div className="space-y-6">
      {/* CEO Campaign Directive + KPI Grid */}
      <div className="grid xl:grid-cols-12 gap-5">
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-7 rounded-xl border border-[#E5E5E5] bg-white p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#545454]">
                CEO Command Directive
              </span>
              <h2 className="text-lg font-extrabold text-black tracking-tight mt-0.5">
                Launch Autonomous Outreach Campaign
              </h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.area}
                  type="button"
                  onClick={() => {
                    setArea(p.area);
                    setNiche(p.niche);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#F6F6F6] hover:bg-[#EEEEEE] text-[11px] font-medium text-[#111111] border border-[#E5E5E5] transition cursor-pointer"
                >
                  {p.area}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1.5">
                Target City / Area
              </label>
              <input
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="e.g. Malviya Nagar, Jaipur"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F6F6] border border-[#E5E5E5] focus:bg-white focus:border-black outline-none text-sm text-black placeholder:text-[#767676]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1.5">
                Business Niche (No Website)
              </label>
              <input
                type="text"
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                placeholder="e.g. Cafes, Gyms, Real Estate"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F6F6] border border-[#E5E5E5] focus:bg-white focus:border-black outline-none text-sm text-black placeholder:text-[#767676]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#545454] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoScout}
                onChange={(e) => setAutoScout(e.target.checked)}
                className="rounded border-[#D4D4D4] accent-black"
              />
              <span>Auto-delegate to Manager &rarr; Scout Agent</span>
            </label>

            <button
              type="submit"
              disabled={launchingCampaign}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-black hover:bg-[#222222] disabled:opacity-50 text-white font-semibold text-xs sm:text-sm transition cursor-pointer"
            >
              {launchingCampaign ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>CEO &amp; Scout Running...</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Launch Campaign</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Monochrome KPI Strip + Active Strategy */}
        <div className="xl:col-span-5 flex flex-col gap-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              { label: 'Leads Found', value: metrics?.totalLeads ?? 0, action: 'leads' },
              { label: 'Pitched', value: metrics?.pitchedLeads ?? 0, action: 'chat' },
              { label: 'Reqs Ready', value: metrics?.qualifiedLeads ?? 0, action: 'chat' },
              { label: 'Sites Built', value: metrics?.websitesBuilt ?? 0, action: 'studio' },
              { label: 'Messages', value: metrics?.totalMessages ?? 0, action: 'chat' },
              {
                label: 'Hinglish QA',
                value: `${metrics?.avgHinglishQaScore ?? 100}%`,
                action: 'chat',
              },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigateTab(item.action)}
                className="text-left rounded-xl border border-[#E5E5E5] bg-white hover:bg-[#F6F6F6] p-3.5 transition cursor-pointer"
              >
                <div className="text-[11px] font-medium text-[#545454]">{item.label}</div>
                <div className="text-xl font-extrabold text-black mt-0.5 font-mono tracking-tight">
                  {item.value}
                </div>
              </button>
            ))}
          </div>

          {latestCampaign && (
            <div className="rounded-xl border border-[#E5E5E5] bg-[#F6F6F6] p-4 text-xs space-y-1.5">
              <div className="flex items-center justify-between font-bold text-black">
                <span className="inline-flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5" />
                  Active Strategy: {latestCampaign.area}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[10px] uppercase px-2 py-0.5 rounded-full bg-white border border-[#E5E5E5] text-[#111111]">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      latestCampaign.mode === 'live' ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                    }`}
                  />
                  {latestCampaign.mode}
                </span>
              </div>
              <p className="text-[#545454] leading-relaxed">{latestCampaign.goalSummary}</p>
              {latestCampaign.strategy?.recommendedOffer && (
                <p className="text-black font-semibold">
                  Offer Anchor: {latestCampaign.strategy.recommendedOffer}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Architectural Hierarchical Org Chart */}
      <div className="rounded-xl border border-[#E5E5E5] bg-[#F6F6F6] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-black tracking-tight">
              Hierarchical Multi-Agent Org-Chart
            </h2>
            <p className="text-xs text-[#545454]">
              CEO sets strategy &rarr; Manager delegates &amp; enforces QA &rarr; Specialists execute
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#E5E5E5] text-[11px] font-medium text-[#111111]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
            Real-time stream active
          </span>
        </div>

        <div className="flex flex-col items-center">
          {/* Tier 1: CEO */}
          <div className="w-full max-w-md">
            {byRole.ceo && <AgentNode agent={byRole.ceo} />}
          </div>

          <div className="flex flex-col items-center py-1.5 text-[#A3A3A3]">
            <div className="w-px h-4 bg-[#D4D4D4]" />
            <ArrowDown className="w-3.5 h-3.5 -mt-1" />
          </div>

          {/* Tier 2: Manager */}
          <div className="w-full max-w-md">
            {byRole.manager && <AgentNode agent={byRole.manager} />}
          </div>

          <div className="hidden lg:flex w-2/3 items-center justify-center py-3">
            <div className="w-full h-px bg-[#D4D4D4]" />
          </div>
          <div className="lg:hidden py-1.5 text-[#A3A3A3]">
            <ArrowDown className="w-3.5 h-3.5" />
          </div>

          {/* Tier 3: Specialists */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 w-full">
            {byRole.scout && <AgentNode agent={byRole.scout} />}
            {byRole.closer && <AgentNode agent={byRole.closer} />}
            {byRole.builder && <AgentNode agent={byRole.builder} />}
          </div>
        </div>
      </div>

      {/* Monochrome Terminal-Style Activity Feed */}
      <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#E5E5E5] bg-[#FAFAFA]">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-black" />
            <h3 className="text-sm font-bold text-black tracking-tight">
              Live Operations Feed
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {['all', 'ceo', 'manager', 'scout', 'closer', 'builder'].map((role) => (
              <button
                key={role}
                onClick={() => setLogFilter(role)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize transition cursor-pointer ${
                  logFilter === role
                    ? 'bg-black text-white'
                    : 'bg-white text-[#545454] hover:text-black border border-[#E5E5E5]'
                }`}
              >
                {role}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-[#E5E5E5] font-mono">
          {filteredLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#545454] font-sans">
              No agent activity yet. Launch a campaign above or run the Scout Agent to start.
            </div>
          ) : (
            filteredLogs.map((log) => (
              <div
                key={log.id}
                className="px-5 py-3 hover:bg-[#F6F6F6] transition flex items-start gap-3"
              >
                <span className="text-[11px] text-[#767676] shrink-0 pt-0.5">
                  {new Date(log.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
                <span className="px-2 py-0.5 rounded bg-black text-white text-[10px] font-bold uppercase tracking-wider shrink-0">
                  {log.agentRole}
                </span>
                <div className="min-w-0 flex-1 font-sans">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-black">{log.action}</span>
                    {log.mode && log.mode !== 'system' && (
                      <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-[#F6F6F6] border border-[#E5E5E5] font-mono text-[#545454]">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            log.mode === 'live' ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                          }`}
                        />
                        {log.mode}
                      </span>
                    )}
                  </div>
                  {log.detail && (
                    <p className="text-xs text-[#545454] mt-0.5 break-words">{log.detail}</p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
