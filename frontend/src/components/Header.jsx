import {
  Activity,
  Code2,
  Gauge,
  MessageSquare,
  Search,
  Settings,
} from 'lucide-react';

const TABS = [
  { id: 'org', label: 'Org-Chart & Logs', icon: Activity },
  { id: 'leads', label: 'Lead Finder', icon: Search },
  { id: 'chat', label: 'Client Chat', icon: MessageSquare },
  { id: 'studio', label: 'Website Studio', icon: Code2 },
];

export default function Header({
  activeTab,
  onSelectTab,
  settings,
  rateLimiter,
  metrics,
  onOpenSettings,
}) {
  const rpmUsed = rateLimiter?.rpmUsed ?? 0;
  const maxRpm = rateLimiter?.maxRpm ?? settings?.maxRpm ?? 10;
  const queueLength = rateLimiter?.queueLength ?? 0;
  const isThrottled = Boolean(rateLimiter?.lastThrottleMs > 0 || rateLimiter?.retrying);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E5E5E5]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
          {/* Geometric Brand Lockup */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-black text-white flex items-center justify-center font-extrabold text-sm tracking-tighter">
              KZ
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-extrabold uppercase tracking-tight text-black">
                  AIgentBuilds
                </h1>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-mono font-medium bg-[#F6F6F6] text-[#545454] border border-[#E5E5E5]">
                  {settings?.geminiModel || 'gemini-helium'}
                </span>
              </div>
              <p className="text-[11px] text-[#545454] font-medium">
                Autonomous Web Agency Command Center
              </p>
            </div>
          </div>

          {/* Segmented Tab Switcher (Desktop) */}
          <nav className="hidden lg:flex items-center bg-[#F6F6F6] p-1 rounded-xl border border-[#E5E5E5] gap-1">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              let badge = null;
              if (tab.id === 'leads' && metrics?.totalLeads > 0) badge = metrics.totalLeads;
              if (tab.id === 'chat' && metrics?.totalMessages > 0) badge = metrics.totalMessages;
              if (tab.id === 'studio' && metrics?.websitesBuilt > 0) badge = metrics.websitesBuilt;

              return (
                <button
                  key={tab.id}
                  onClick={() => onSelectTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-black text-white'
                      : 'text-[#545454] hover:text-black hover:bg-[#EEEEEE]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {badge !== null && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                        active ? 'bg-white/20 text-white' : 'bg-[#E5E5E5] text-[#111111]'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Compact Monochrome Telemetry + Settings */}
          <div className="flex items-center gap-2">
            <div
              className="hidden sm:inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#F6F6F6] border border-[#E5E5E5] text-[11px] font-mono text-[#111111]"
              title="Gemini Free-Tier Request Queue"
            >
              <Gauge className="w-3.5 h-3.5 text-[#545454]" />
              <span>
                {rpmUsed}/{maxRpm} RPM
              </span>
              {isThrottled && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" title="Throttling / Retrying" />
              )}
              {queueLength > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-black text-white text-[10px]">
                  Q:{queueLength}
                </span>
              )}
            </div>

            <button
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F6F6F6] hover:bg-[#EEEEEE] border border-[#E5E5E5] text-[11px] font-semibold text-[#111111] transition cursor-pointer"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  settings?.hasGeminiKey ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                }`}
              />
              <span>{settings?.hasGeminiKey ? 'Live' : 'Demo'}</span>
            </button>

            <button
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#F6F6F6] border border-[#E5E5E5] text-xs font-semibold text-black transition cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Settings</span>
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Segmented Tab Bar */}
        <nav className="lg:hidden flex items-center gap-1 overflow-x-auto pb-2.5">
          <div className="inline-flex items-center bg-[#F6F6F6] p-1 rounded-xl border border-[#E5E5E5] gap-1 min-w-full sm:min-w-0">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => onSelectTab(tab.id)}
                  className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                    active ? 'bg-black text-white' : 'text-[#545454] hover:text-black'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </header>
  );
}
