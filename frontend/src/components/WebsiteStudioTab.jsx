import { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Globe,
  Loader2,
  Monitor,
  Rocket,
  Send,
  ShieldCheck,
  Smartphone,
  Tablet,
  Wand2,
} from 'lucide-react';

export default function WebsiteStudioTab({
  leads,
  selectedLeadId,
  onSelectLead,
  website,
  onGenerateWebsite,
  onDeployLive,
  onSendLiveLink,
  generating,
  deploying,
  sendingLiveLink,
}) {
  const [viewMode, setViewMode] = useState('preview'); // preview | code
  const [viewport, setViewport] = useState('desktop'); // desktop | tablet | mobile
  const [activeFile, setActiveFile] = useState('index.html');
  const [copied, setCopied] = useState(false);

  const selectedLead = (leads || []).find((l) => l.id === selectedLeadId) || leads?.[0] || null;
  const files = website?.files || {};
  const fileNames = Object.keys(files);
  const currentCode = files[activeFile] || files['index.html'] || '';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(String(currentCode));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const previewWidthClass =
    viewport === 'mobile'
      ? 'w-[390px]'
      : viewport === 'tablet'
        ? 'w-[768px]'
        : 'w-full';

  return (
    <div className="space-y-4">
      {/* Studio Control Bar */}
      <div className="rounded-xl border border-[#E5E5E5] bg-white p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="min-w-[220px] flex-1 max-w-sm">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#545454] mb-1">
              Target Client Lead
            </label>
            <select
              value={selectedLead?.id || ''}
              onChange={(e) => onSelectLead(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F6F6F6] border border-[#E5E5E5] focus:border-black text-xs sm:text-sm text-black font-medium outline-none"
            >
              {(leads || []).length === 0 ? (
                <option value="">No leads discovered yet</option>
              ) : (
                leads.map((lead) => (
                  <option key={lead.id} value={lead.id}>
                    {lead.name} ({lead.city} &bull; {lead.category})
                  </option>
                ))
              )}
            </select>
          </div>

          <button
            type="button"
            disabled={!selectedLead || generating}
            onClick={() => selectedLead && onGenerateWebsite(selectedLead.id)}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-black hover:bg-[#222222] disabled:opacity-50 text-white font-semibold text-xs sm:text-sm transition cursor-pointer"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Extractor &rarr; Builder &rarr; QA...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                <span>Generate Client Website from Chat</span>
              </>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-[#F6F6F6] border border-[#E5E5E5] p-1">
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                viewMode === 'preview'
                  ? 'bg-black text-white'
                  : 'text-[#545454] hover:text-black'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('code')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                viewMode === 'code'
                  ? 'bg-black text-white'
                  : 'text-[#545454] hover:text-black'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Code</span>
            </button>
          </div>

          {website && (
            <>
              <a
                href={`/api/websites/${website.id}/preview`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-[#F6F6F6] border border-[#E5E5E5] text-xs font-semibold text-black"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>New Tab</span>
              </a>
              <a
                href={`/api/websites/${website.id}/download`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-[#F6F6F6] border border-black text-black font-semibold text-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download ZIP</span>
              </a>
              <button
                type="button"
                disabled={deploying}
                onClick={() => onDeployLive(website.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-black hover:bg-[#222222] disabled:opacity-50 text-white font-semibold text-xs cursor-pointer"
              >
                {deploying ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deploying...</span>
                  </>
                ) : (
                  <>
                    <Rocket className="w-3.5 h-3.5" />
                    <span>{website.deployedUrl ? 'Re-Deploy Live' : 'Deploy Live'}</span>
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {website?.deployedUrl && (
        <div className="rounded-xl border border-[#E5E5E5] bg-[#F6F6F6] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="w-2 h-2 rounded-full bg-[#10B981] shrink-0" />
            <Globe className="w-4 h-4 text-black shrink-0" />
            <div>
              <span className="font-bold text-black">Live Netlify URL: </span>
              <a
                href={website.deployedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[#111111] underline underline-offset-2 hover:text-black"
              >
                {website.deployedUrl}
              </a>
            </div>
          </div>
          {selectedLead && (
            <button
              type="button"
              disabled={sendingLiveLink}
              onClick={() => onSendLiveLink(selectedLead.id, website.deployedUrl)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-black hover:bg-[#222222] disabled:opacity-50 text-white font-semibold text-xs cursor-pointer"
            >
              {sendingLiveLink ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>Send Live URL in Chat</span>
            </button>
          )}
        </div>
      )}

      {!website ? (
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-14 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-[#F6F6F6] border border-[#E5E5E5] flex items-center justify-center mx-auto">
            <Code2 className="w-6 h-6 text-black" />
          </div>
          <h3 className="text-base font-extrabold text-black tracking-tight">
            Auto-Website Studio Ready
          </h3>
          <p className="text-xs text-[#545454] max-w-md mx-auto leading-relaxed">
            Select a client lead above and click <strong>"Generate Client Website from Chat"</strong>. The Requirement Extractor, Web Builder, and Manager QA agents will compile a responsive HTML5 + Tailwind CSS + JS site ready for preview, live Netlify deploy, or ZIP download.
          </p>
        </div>
      ) : (
        <div className="grid xl:grid-cols-12 gap-4">
          {/* Minimalist Browser Frame / Code Pane */}
          <div className="xl:col-span-8 rounded-xl border border-[#E5E5E5] bg-white overflow-hidden flex flex-col min-h-[620px]">
            {viewMode === 'preview' ? (
              <>
                <div className="px-4 py-2.5 border-b border-[#E5E5E5] bg-[#F6F6F6] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs min-w-0">
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#D4D4D4]" />
                      <span className="w-2.5 h-2.5 rounded-full bg-[#D4D4D4]" />
                      <span className="w-2.5 h-2.5 rounded-full bg-[#D4D4D4]" />
                    </div>
                    <span className="ml-2 px-3 py-1 rounded-md bg-white border border-[#E5E5E5] font-mono text-[11px] text-[#545454] truncate">
                      preview://{website.businessName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.in
                    </span>
                    {website.isTeaser && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#E5E5E5] text-[10px] font-semibold text-black shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
                        Teaser
                      </span>
                    )}
                  </div>
                  <div className="inline-flex items-center gap-1 bg-white border border-[#E5E5E5] rounded-lg p-0.5 shrink-0">
                    {[
                      ['desktop', Monitor],
                      ['tablet', Tablet],
                      ['mobile', Smartphone],
                    ].map(([key, Icon]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setViewport(key)}
                        className={`p-1.5 rounded-md cursor-pointer transition ${
                          viewport === key
                            ? 'bg-black text-white'
                            : 'text-[#545454] hover:text-black'
                        }`}
                        title={`${key} viewport`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex-1 bg-[#EEEEEE] p-3 sm:p-4 flex justify-center overflow-auto">
                  <iframe
                    key={`${website.id}-${website.updatedAt}`}
                    title={`${website.businessName} Live Preview`}
                    src={`/api/websites/${website.id}/preview`}
                    className={`${previewWidthClass} h-[620px] rounded-lg border border-[#E5E5E5] bg-white transition-all duration-200`}
                  />
                </div>
              </>
            ) : (
              <>
                <div className="px-4 py-2.5 border-b border-[#E5E5E5] bg-[#F6F6F6] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {fileNames.map((fname) => (
                      <button
                        key={fname}
                        type="button"
                        onClick={() => setActiveFile(fname)}
                        className={`px-3 py-1 rounded-lg text-xs font-mono font-medium cursor-pointer transition ${
                          activeFile === fname
                            ? 'bg-black text-white'
                            : 'bg-white text-[#545454] border border-[#E5E5E5] hover:text-black'
                        }`}
                      >
                        {fname}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white hover:bg-[#EEEEEE] border border-[#E5E5E5] text-xs font-semibold text-black cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="flex-1 p-4 overflow-auto text-xs font-mono text-[#111111] bg-[#FAFAFA] max-h-[640px] leading-relaxed">
                  <code>{currentCode}</code>
                </pre>
              </>
            )}
          </div>

          {/* Right Sidebar: Manager QA + Extracted Spec */}
          <div className="xl:col-span-4 space-y-4">
            <div className="rounded-xl border border-[#E5E5E5] bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-black" />
                  <h3 className="text-sm font-extrabold text-black tracking-tight">
                    Manager Code QA
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold font-mono bg-[#F6F6F6] text-black border border-[#E5E5E5]">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      website.qaPassed ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                    }`}
                  />
                  {website.qaScore}/100
                </span>
              </div>
              <p className="text-xs text-[#545454] leading-relaxed">{website.qaNotes}</p>
              <div className="space-y-2 pt-1">
                {(website.qaChecks || []).map((chk) => (
                  <div
                    key={chk.name}
                    className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#F6F6F6] border border-[#E5E5E5] text-xs"
                  >
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 mt-1.5 ${
                        chk.passed ? 'bg-[#10B981]' : 'bg-[#EF4444]'
                      }`}
                    />
                    <div>
                      <div className="font-bold text-black">{chk.name}</div>
                      <div className="text-[11px] text-[#545454]">{chk.note}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#E5E5E5] bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-black tracking-tight">
                  Extracted Client Spec
                </h3>
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-[#F6F6F6] border border-[#E5E5E5] text-[#545454]">
                  {website.mode}
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between py-1.5 border-b border-[#E5E5E5]">
                  <span className="text-[#545454]">Theme</span>
                  <span className="font-semibold text-black">
                    {website.spec?.theme?.paletteName} ({website.spec?.theme?.styleMode})
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-[#E5E5E5]">
                  <span className="text-[#545454]">Swatches</span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-4 h-4 rounded-full border border-[#E5E5E5]"
                      style={{ background: website.spec?.theme?.primaryHex }}
                      title={website.spec?.theme?.primaryHex}
                    />
                    <span
                      className="w-4 h-4 rounded-full border border-[#E5E5E5]"
                      style={{ background: website.spec?.theme?.accentHex }}
                      title={website.spec?.theme?.accentHex}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-[#E5E5E5]">
                  <span className="text-[#545454]">WhatsApp CTA</span>
                  <span className="font-mono font-semibold text-black">
                    +{website.spec?.whatsappNumber}
                  </span>
                </div>
                <div className="pt-1">
                  <span className="text-[#545454] font-medium block mb-1.5">
                    Compiled Offerings ({(website.spec?.offerings || []).length})
                  </span>
                  <div className="space-y-1.5">
                    {(website.spec?.offerings || []).slice(0, 4).map((o) => (
                      <div
                        key={o.name}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#F6F6F6] border border-[#E5E5E5]"
                      >
                        <span className="text-black font-medium truncate pr-2">{o.name}</span>
                        <span className="font-mono font-bold text-[#111111] shrink-0">
                          {o.price}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
