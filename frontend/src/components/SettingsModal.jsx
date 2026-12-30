import { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Loader2, Save, X } from 'lucide-react';

export default function SettingsModal({ open, settings, onClose, onSave }) {
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [googlePlacesApiKey, setGooglePlacesApiKey] = useState('');
  const [publicBaseUrl, setPublicBaseUrl] = useState('http://localhost:4000');
  const [netlifyAuthToken, setNetlifyAuthToken] = useState('');
  const [whatsappToken, setWhatsappToken] = useState('');
  const [whatsappPhoneNumberId, setWhatsappPhoneNumberId] = useState('');
  const [whatsappVerifyToken, setWhatsappVerifyToken] = useState('ai-agency-verify');
  const [maxRpm, setMaxRpm] = useState(10);
  const [showSecrets, setShowSecrets] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && settings) {
      setGeminiApiKey(settings.geminiKeyMasked || '');
      setGooglePlacesApiKey(settings.placesKeyMasked || '');
      setPublicBaseUrl(settings.publicBaseUrl || 'http://localhost:4000');
      setNetlifyAuthToken(settings.netlifyTokenMasked || '');
      setWhatsappToken(settings.whatsappTokenMasked || '');
      setWhatsappPhoneNumberId(settings.whatsappPhoneNumberId || '');
      setWhatsappVerifyToken(settings.whatsappVerifyToken || 'ai-agency-verify');
      setMaxRpm(settings.maxRpm || 10);
      setError('');
    }
  }, [open, settings]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSave({
        geminiApiKey,
        googlePlacesApiKey,
        publicBaseUrl,
        netlifyAuthToken,
        whatsappToken,
        whatsappPhoneNumberId,
        whatsappVerifyToken,
        maxRpm: Number(maxRpm),
      });
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-xl border border-black bg-white overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E5E5]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-black text-white flex items-center justify-center">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-black tracking-tight">
                Agency Configuration &amp; Keys
              </h3>
              <p className="text-[11px] text-[#545454]">
                Persisted safely in <code className="text-black">backend/.env</code>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#545454] hover:text-black hover:bg-[#F6F6F6] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          <div className="flex items-center justify-between text-xs bg-[#F6F6F6] border border-[#E5E5E5] rounded-lg px-3.5 py-2.5">
            <span className="text-[#545454] font-medium">Active Model:</span>
            <span className="font-mono text-black font-bold">
              {settings?.geminiModel || 'gemini-helium'}
            </span>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-black">GEMINI_API_KEY</label>
              <button
                type="button"
                onClick={() => setShowSecrets((s) => !s)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#545454] hover:text-black cursor-pointer"
              >
                {showSecrets ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                <span>{showSecrets ? 'Hide' : 'Reveal'}</span>
              </button>
            </div>
            <input
              type={showSecrets ? 'text' : 'password'}
              value={geminiApiKey}
              onChange={(e) => setGeminiApiKey(e.target.value)}
              placeholder="AIzaSy... (leave blank for Demo Mode)"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F6F6] border border-[#E5E5E5] focus:bg-white focus:border-black outline-none text-xs font-mono text-black"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-black mb-1.5">
              GOOGLE_PLACES_API_KEY{' '}
              <span className="text-[#767676] font-normal">
                (Optional — blank uses free OSM Overpass + Web)
              </span>
            </label>
            <input
              type={showSecrets ? 'text' : 'password'}
              value={googlePlacesApiKey}
              onChange={(e) => setGooglePlacesApiKey(e.target.value)}
              placeholder="Leave blank for OpenStreetMap Overpass + DuckDuckGo"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F6F6] border border-[#E5E5E5] focus:bg-white focus:border-black outline-none text-xs font-mono text-black"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-black mb-1.5">
                PUBLIC_BASE_URL <span className="text-[#767676] font-normal">(Teasers)</span>
              </label>
              <input
                type="url"
                value={publicBaseUrl}
                onChange={(e) => setPublicBaseUrl(e.target.value)}
                placeholder="http://localhost:4000"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F6F6] border border-[#E5E5E5] focus:bg-white focus:border-black outline-none text-xs font-mono text-black"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-black mb-1.5">
                NETLIFY_AUTH_TOKEN <span className="text-[#767676] font-normal">(Deploy)</span>
              </label>
              <input
                type={showSecrets ? 'text' : 'password'}
                value={netlifyAuthToken}
                onChange={(e) => setNetlifyAuthToken(e.target.value)}
                placeholder="Netlify Personal Access Token"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F6F6] border border-[#E5E5E5] focus:bg-white focus:border-black outline-none text-xs font-mono text-black"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-black mb-1.5">
                WHATSAPP_TOKEN <span className="text-[#767676] font-normal">(Optional)</span>
              </label>
              <input
                type={showSecrets ? 'text' : 'password'}
                value={whatsappToken}
                onChange={(e) => setWhatsappToken(e.target.value)}
                placeholder="Meta Cloud API Bearer token"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F6F6] border border-[#E5E5E5] focus:bg-white focus:border-black outline-none text-xs font-mono text-black"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-black mb-1.5">
                WHATSAPP_PHONE_NUMBER_ID
              </label>
              <input
                type="text"
                value={whatsappPhoneNumberId}
                onChange={(e) => setWhatsappPhoneNumberId(e.target.value)}
                placeholder="e.g. 10482910384712"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F6F6] border border-[#E5E5E5] focus:bg-white focus:border-black outline-none text-xs font-mono text-black"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 items-center">
            <div>
              <label className="block text-xs font-semibold text-black mb-1.5">
                WHATSAPP_VERIFY_TOKEN
              </label>
              <input
                type="text"
                value={whatsappVerifyToken}
                onChange={(e) => setWhatsappVerifyToken(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F6F6] border border-[#E5E5E5] focus:bg-white focus:border-black outline-none text-xs font-mono text-black"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-black">
                  Free-Tier Throttle (Max RPM)
                </label>
                <span className="text-xs font-mono text-black font-bold">{maxRpm} RPM</span>
              </div>
              <input
                type="range"
                min="2"
                max="30"
                value={maxRpm}
                onChange={(e) => setMaxRpm(Number(e.target.value))}
                className="w-full accent-black"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-[#EF4444] bg-[#FEF2F2] px-3.5 py-2 text-xs text-[#B91C1C]">
              {error}
            </div>
          )}

          <div className="pt-2 border-t border-[#E5E5E5] flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={onClose}
              className="sm:w-1/3 px-4 py-2.5 rounded-lg bg-[#F6F6F6] hover:bg-[#EEEEEE] border border-[#E5E5E5] text-xs font-semibold text-black cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="sm:flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-black hover:bg-[#222222] disabled:opacity-50 text-white font-semibold text-xs cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Save Configuration</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
