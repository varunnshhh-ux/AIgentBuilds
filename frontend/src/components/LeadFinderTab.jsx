import { useState } from 'react';
import {
  Building2,
  Loader2,
  MapPin,
  MessageSquare,
  Phone,
  Search,
  Sparkles,
  Star,
  Trash2,
  Wand2,
} from 'lucide-react';

const CATEGORY_CHIPS = ['Cafes', 'Gyms', 'Real Estate', 'Clinics', 'Salons'];

const WEBSITE_STATUS_META = {
  NO_WEBSITE: { label: 'No Website', dot: 'bg-[#EF4444]' },
  INSTAGRAM_ONLY: { label: 'Instagram Only', dot: 'bg-[#F59E0B]' },
  JUSTDIAL_ONLY: { label: 'Directory Only', dot: 'bg-[#F59E0B]' },
  MAPS_ONLY: { label: 'Maps Only', dot: 'bg-[#F59E0B]' },
};

const FILTER_PILLS = [
  { id: 'all', label: 'All', dot: null },
  { id: 'no_website', label: 'No Website', dot: 'bg-[#EF4444]' },
  { id: 'social_only', label: 'Social Only', dot: 'bg-[#F59E0B]' },
  { id: 'pitched', label: 'Pitched', dot: 'bg-[#10B981]' },
  { id: 'requirements_ready', label: 'Reqs Ready', dot: 'bg-[#10B981]' },
  { id: 'website_built', label: 'Built', dot: 'bg-[#10B981]' },
];

export default function LeadFinderTab({
  leads,
  onRunScout,
  scouting,
  lastScoutMeta,
  onOpenChat,
  onOpenStudio,
  onGenerateTeaser,
  teaserLeadId,
  onDeleteLead,
}) {
  const [city, setCity] = useState('Malviya Nagar, Jaipur');
  const [category, setCategory] = useState('Cafes');
  const [searchText, setSearchText] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!city.trim() || !category.trim()) return;
    onRunScout({ city: city.trim(), category: category.trim() });
  };

  const filtered = (leads || []).filter((lead) => {
    if (activeFilter === 'no_website' && lead.websiteStatus !== 'NO_WEBSITE') return false;
    if (
      activeFilter === 'social_only' &&
      !['INSTAGRAM_ONLY', 'JUSTDIAL_ONLY', 'MAPS_ONLY'].includes(lead.websiteStatus)
    ) {
      return false;
    }
    if (
      activeFilter === 'pitched' &&
      !['pitched', 'in_conversation'].includes(lead.pipelineStage)
    ) {
      return false;
    }
    if (activeFilter === 'requirements_ready' && lead.pipelineStage !== 'requirements_ready') {
      return false;
    }
    if (activeFilter === 'website_built' && lead.pipelineStage !== 'website_built') {
      return false;
    }
    if (searchText.trim()) {
      const q = searchText.toLowerCase();
      return (
        lead.name.toLowerCase().includes(q) ||
        lead.city.toLowerCase().includes(q) ||
        lead.category.toLowerCase().includes(q) ||
        lead.address.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Scout Discovery Launcher */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-[#E5E5E5] bg-white p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#545454]">
              Scout Agent &bull; Lead Discovery
            </span>
            <h2 className="text-lg font-extrabold text-black tracking-tight mt-0.5">
              Discover Local Businesses Without Official Websites
            </h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_CHIPS.map((cat) => {
              const selected = category.toLowerCase() === cat.toLowerCase();
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                    selected
                      ? 'bg-black text-white border-black'
                      : 'bg-[#F6F6F6] text-[#545454] border-[#E5E5E5] hover:text-black hover:bg-[#EEEEEE]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-[#111111] mb-1.5">
              City / Area
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Malviya Nagar, Jaipur"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F6F6] border border-[#E5E5E5] focus:bg-white focus:border-black outline-none text-sm text-black"
            />
          </div>
          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold text-[#111111] mb-1.5">
              Business Category
            </label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Cafes, Gyms, Real Estate, Clinics..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F6F6] border border-[#E5E5E5] focus:bg-white focus:border-black outline-none text-sm text-black"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={scouting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-black hover:bg-[#222222] disabled:opacity-50 text-white font-semibold text-sm transition cursor-pointer"
            >
              {scouting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Scouting...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  <span>Run Scout Agent</span>
                </>
              )}
            </button>
          </div>
        </div>

        {lastScoutMeta && (
          <div className="rounded-lg border border-[#E5E5E5] bg-[#F6F6F6] px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
            <div className="text-[#111111] flex items-center gap-2 flex-wrap">
              <span className="w-2 h-2 rounded-full bg-[#10B981]" />
              <strong className="text-black">
                {lastScoutMeta.sourceModes?.includes('google_places_live')
                  ? 'Google Places API (Live)'
                  : lastScoutMeta.sourceModes?.some((m) =>
                        ['osm_overpass_live', 'osm_ddg_live', 'ddg_public_live'].includes(m),
                      )
                    ? 'OpenStreetMap + Public Web Discovery (Live)'
                    : 'Localized Demo Directory (Offline Fallback)'}
              </strong>
              <span className="text-[#545454]">
                Scanned {lastScoutMeta.totalScanned} &rarr; Excluded {lastScoutMeta.excludedCount}{' '}
                with websites &rarr; Stored {lastScoutMeta.leads?.length || 0} qualified leads
              </span>
            </div>
            {lastScoutMeta.excludedSample?.length > 0 && (
              <div className="text-[11px] text-[#545454]">
                Excluded: {lastScoutMeta.excludedSample.map((e) => e.name).join(', ')}
              </div>
            )}
          </div>
        )}
      </form>

      {/* Uber-Style Search & Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-[#767676] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search leads by business, city, or street..."
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#F6F6F6] border border-[#E5E5E5] focus:bg-white focus:border-black text-xs sm:text-sm text-black outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {FILTER_PILLS.map((pill) => {
            const active = activeFilter === pill.id;
            return (
              <button
                key={pill.id}
                onClick={() => setActiveFilter(pill.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                  active
                    ? 'bg-black text-white border-black'
                    : 'bg-white text-[#545454] border-[#E5E5E5] hover:text-black hover:bg-[#F6F6F6]'
                }`}
              >
                {pill.dot && <span className={`w-1.5 h-1.5 rounded-full ${pill.dot}`} />}
                <span>{pill.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Crisp Monochrome Data Table */}
      <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Building2 className="w-8 h-8 text-[#A3A3A3] mx-auto" />
            <p className="text-sm font-bold text-black">No leads match this filter</p>
            <p className="text-xs text-[#545454]">
              Click "Run Scout Agent" above to discover local businesses without official websites.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E5E5] text-[11px] font-bold uppercase tracking-wider text-[#545454] bg-[#F6F6F6]">
                  <th className="py-3 px-4">Business</th>
                  <th className="py-3 px-4">Area &amp; Contact</th>
                  <th className="py-3 px-4">Rating</th>
                  <th className="py-3 px-4">Online Status</th>
                  <th className="py-3 px-4">Stage</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5] text-xs">
                {filtered.map((lead) => {
                  const webMeta =
                    WEBSITE_STATUS_META[lead.websiteStatus] || WEBSITE_STATUS_META.NO_WEBSITE;

                  return (
                    <tr key={lead.id} className="hover:bg-[#FAFAFA] transition">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-black text-sm tracking-tight">
                          {lead.name}
                        </div>
                        <div className="text-[#545454] mt-0.5 font-medium">{lead.category}</div>
                        {lead.notes && (
                          <div className="text-[11px] text-[#767676] mt-1 max-w-xs line-clamp-1">
                            {lead.notes}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 space-y-1">
                        <div className="flex items-start gap-1.5 text-[#111111]">
                          <MapPin className="w-3.5 h-3.5 text-[#767676] shrink-0 mt-0.5" />
                          <span className="max-w-[220px]">{lead.address}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[#545454] font-mono">
                          <Phone className="w-3 h-3 text-[#767676]" />
                          <span>{lead.phone || 'Not listed'}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F6F6F6] border border-[#E5E5E5] text-black font-bold font-mono">
                          <Star className="w-3 h-3 fill-black text-black" />
                          <span>{lead.rating ? lead.rating.toFixed(1) : 'N/A'}</span>
                        </div>
                        <div className="text-[11px] text-[#767676] mt-1">
                          {lead.reviewCount || 0} reviews
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111]">
                          <span className={`w-1.5 h-1.5 rounded-full ${webMeta.dot}`} />
                          {webMeta.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#E5E5E5] bg-[#F6F6F6] text-[11px] font-semibold text-[#111111] capitalize">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              lead.pipelineStage === 'discovered'
                                ? 'bg-[#767676]'
                                : lead.pipelineStage === 'website_built'
                                  ? 'bg-[#10B981]'
                                  : 'bg-[#F59E0B]'
                            }`}
                          />
                          {lead.pipelineStage.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => onGenerateTeaser(lead.id)}
                            disabled={teaserLeadId === lead.id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F6F6F6] hover:bg-[#EEEEEE] disabled:opacity-50 text-black border border-[#E5E5E5] font-semibold transition cursor-pointer"
                            title="Generate Pitch-First sample site & attach URL in Closer pitch"
                          >
                            {teaserLeadId === lead.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5" />
                            )}
                            <span>Generate Teaser Preview</span>
                          </button>
                          <button
                            onClick={() => onOpenChat(lead.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black hover:bg-[#222222] text-white font-semibold transition cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>Open in Closer</span>
                          </button>
                          <button
                            onClick={() => onOpenStudio(lead.id)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F6F6F6] text-[#111111] border border-[#E5E5E5] font-semibold transition cursor-pointer"
                            title="Open in Website Studio"
                          >
                            <Wand2 className="w-3.5 h-3.5" />
                            <span>Studio</span>
                          </button>
                          <button
                            onClick={() => onDeleteLead(lead.id)}
                            className="p-1.5 rounded-lg text-[#767676] hover:text-[#EF4444] hover:bg-[#F6F6F6] transition cursor-pointer"
                            title="Remove Lead"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
