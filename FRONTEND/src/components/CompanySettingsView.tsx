import React, { useState } from 'react';
import {
  Building2,
  Plus,
  Check,
  Trash2,
  Webhook,
  ShieldCheck,
  Sparkles,
  Database,
  RefreshCw,
} from 'lucide-react';
import type { SenderCompanyProfile } from '../types/trade';

interface CompanySettingsViewProps {
  companies: SenderCompanyProfile[];
  activeCompanyId: string;
  webhookUrl: string;
  backendUrl: string;
  mongoSyncEnabled: boolean;
  mongoStatusText: string | null;
  onSelectActiveCompany: (id: string) => void;
  onAddCompany: (company: SenderCompanyProfile) => void;
  onUpdateCompany: (company: SenderCompanyProfile) => void;
  onDeleteCompany: (id: string) => void;
  onWebhookUrlChange: (url: string) => void;
  onBackendUrlChange: (url: string) => void;
  onConnectMongoBackend: () => Promise<void>;
  onDisconnectMongoBackend: () => void;
}

const COLOR_SWATCHES = ['#4f46e5', '#059669', '#0284c7', '#d97706', '#e11d48', '#7c3aed'];

export const CompanySettingsView: React.FC<CompanySettingsViewProps> = ({
  companies,
  activeCompanyId,
  webhookUrl,
  backendUrl,
  mongoSyncEnabled,
  mongoStatusText,
  onSelectActiveCompany,
  onAddCompany,
  onUpdateCompany,
  onDeleteCompany,
  onWebhookUrlChange,
  onBackendUrlChange,
  onConnectMongoBackend,
  onDisconnectMongoBackend,
}) => {
  const [editing, setEditing] = useState<SenderCompanyProfile>(
    companies.find((c) => c.id === activeCompanyId) ?? companies[0]
  );
  const [savedToast, setSavedToast] = useState(false);
  const [testingMongo, setTestingMongo] = useState(false);

  const handleSelectProfile = (comp: SenderCompanyProfile) => {
    onSelectActiveCompany(comp.id);
    setEditing(comp);
  };

  const handleCreateNew = () => {
    const newComp: SenderCompanyProfile = {
      id: `comp-${Date.now()}`,
      name: 'New Export Venture Ltd.',
      tagline: 'Global Import & Export Division',
      senderName: 'Export Desk',
      senderEmail: 'sales@newexportventure.com',
      phone: '+91 90000 00000',
      website: 'www.newexportventure.com',
      address: 'Trade Center, Port Zone',
      iecOrLicense: 'IEC: Pending',
      accentHex: COLOR_SWATCHES[companies.length % COLOR_SWATCHES.length],
      signature:
        'Best Regards,\nExport Desk\nNew Export Venture Ltd.\nwww.newexportventure.com',
    };
    onAddCompany(newComp);
    onSelectActiveCompany(newComp.id);
    setEditing(newComp);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateCompany(editing);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            My Import-Export Companies &amp; Mail Settings
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Manage multiple company profiles &amp; signatures so you can switch sender identity before blasting a country.
          </p>
        </div>

        <button
          onClick={handleCreateNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add New Company
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Company List */}
        <div className="lg:col-span-4 space-y-3">
          {companies.map((comp) => {
            const isSelected = comp.id === editing.id;
            const isActive = comp.id === activeCompanyId;
            return (
              <div
                key={comp.id}
                onClick={() => handleSelectProfile(comp)}
                className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-indigo-50/70 border-indigo-500 ring-2 ring-indigo-500/15 shadow-sm'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: comp.accentHex }}
                    />
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-sm text-slate-900 truncate">
                        {comp.name}
                      </h3>
                      <p className="text-xs text-slate-600 truncate">{comp.senderEmail}</p>
                    </div>
                  </div>

                  {isActive && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">
                      <Check className="w-3 h-3" /> Active
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-slate-600 mt-2 line-clamp-1">{comp.tagline}</p>
              </div>
            );
          })}

          {/* MongoDB Backend Sync Card */}
          <div className="rounded-2xl bg-indigo-950 text-white p-5 space-y-3 border border-indigo-800/70">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                <h3 className="font-display font-bold text-sm">
                  MongoDB Backend Sync
                </h3>
              </div>
              {mongoSyncEnabled && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                  Connected
                </span>
              )}
            </div>
            <p className="text-xs text-indigo-200 leading-relaxed">
              Connect your Express + MongoDB backend (Compass `localhost:27017` or Atlas) to sync buyers, campaigns, and inbox replies.
            </p>
            <input
              type="url"
              aria-label="MongoDB Backend API URL"
              value={backendUrl}
              onChange={(e) => onBackendUrlChange(e.target.value)}
              placeholder="http://localhost:5000"
              className="w-full rounded-xl border border-indigo-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none"
            />
            {mongoStatusText && (
              <p className="text-[11px] font-medium text-emerald-300">{mongoStatusText}</p>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={testingMongo}
                onClick={async () => {
                  setTestingMongo(true);
                  try {
                    await onConnectMongoBackend();
                  } finally {
                    setTestingMongo(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${testingMongo ? 'animate-spin' : ''}`} />
                {mongoSyncEnabled ? 'Re-Sync Now' : 'Test & Connect MongoDB'}
              </button>
              {mongoSyncEnabled && (
                <button
                  type="button"
                  onClick={onDisconnectMongoBackend}
                  className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
                >
                  Disconnect
                </button>
              )}
            </div>
          </div>

          {/* Optional Webhook / SMTP API Box */}
          <div className="rounded-2xl bg-slate-900 text-white p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Webhook className="w-4 h-4 text-emerald-400" />
              <h3 className="font-display font-bold text-sm">
                Live SMTP / Backend Webhook (Optional)
              </h3>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Connect a Node/Nodemailer, Resend, or Make/Zapier webhook URL here to automatically fire live emails on every batch send.
            </p>
            <input
              type="url"
              aria-label="Live SMTP or backend webhook URL"
              value={webhookUrl}
              onChange={(e) => onWebhookUrlChange(e.target.value)}
              placeholder="https://api.yourcompany.com/send-bulk"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Edit Form */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-8 rounded-3xl bg-white border border-slate-200/80 shadow-sm p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <Building2 className="w-5 h-5 text-indigo-600" />
              <h3 className="font-display font-bold text-base text-slate-900">
                Edit Company Profile
              </h3>
            </div>

            {companies.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  onDeleteCompany(editing.id);
                  const fallback = companies.find((c) => c.id !== editing.id);
                  if (fallback) setEditing(fallback);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete Profile
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-semibold text-slate-600">Company Name</span>
              <input
                type="text"
                required
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-600">Export Tagline / Products</span>
              <input
                type="text"
                value={editing.tagline}
                onChange={(e) => setEditing({ ...editing, tagline: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-600">Sender Name</span>
              <input
                type="text"
                required
                value={editing.senderName}
                onChange={(e) => setEditing({ ...editing, senderName: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-600">Sender Email</span>
              <input
                type="email"
                required
                value={editing.senderEmail}
                onChange={(e) => setEditing({ ...editing, senderEmail: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-600">Phone / WhatsApp</span>
              <input
                type="text"
                value={editing.phone}
                onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-600">IEC / Export License</span>
              <input
                type="text"
                value={editing.iecOrLicense}
                onChange={(e) => setEditing({ ...editing, iecOrLicense: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
              />
            </label>
          </div>

          <div>
            <span className="text-xs font-semibold text-slate-600 block mb-2">
              Brand Accent Color
            </span>
            <div className="flex gap-2.5">
              {COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Select brand color ${hex}`}
                  onClick={() => setEditing({ ...editing, accentHex: hex })}
                  className={`w-8 h-8 rounded-full transition-transform cursor-pointer ${
                    editing.accentHex === hex ? 'scale-110 ring-2 ring-offset-2 ring-slate-900' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-semibold text-slate-600">
              Email Signature (Used by {'{{Signature}}'})
            </span>
            <textarea
              rows={4}
              value={editing.signature}
              onChange={(e) => setEditing({ ...editing, signature: e.target.value })}
              className="mt-1 w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-800 focus:bg-white focus:border-indigo-500 focus:outline-none"
            />
          </label>

          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Saved automatically to your browser storage
            </div>

            <div className="flex items-center gap-3">
              {savedToast && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                  <Sparkles className="w-3.5 h-3.5" /> Saved!
                </span>
              )}
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-sm cursor-pointer"
              >
                Save Company Profile
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
