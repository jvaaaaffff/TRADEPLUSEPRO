import React, { useMemo, useState } from 'react';
import {
  UploadCloud,
  Send,
  Globe,
  Users,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  TrendingUp,
  MailCheck,
  Ship,
  X,
  Download,
  RotateCcw,
} from 'lucide-react';
import type {
  ActiveTab,
  CampaignRecord,
  ClientRecord,
  CountrySegment,
  TradeRegion,
} from '../types/trade';
import { downloadDispatchCsv } from '../utils/mailUtils';

interface DashboardViewProps {
  clients: ClientRecord[];
  countrySegments: CountrySegment[];
  campaigns: CampaignRecord[];
  fileName: string;
  isHydrated: boolean;
  responseStats: { sent: number; replied: number; ratePct: number };
  onNavigate: (tab: ActiveTab) => void;
  onLoadSampleData: () => void;
  onComposeForCountry: (country: string) => void;
  onCloneCampaign: (campaign: CampaignRecord) => void;
}

const REGIONS: Array<'All' | TradeRegion> = [
  'All',
  'Middle East',
  'North America',
  'Europe',
  'Asia-Pacific',
  'Africa',
  'South America',
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  clients,
  countrySegments,
  campaigns,
  fileName,
  isHydrated,
  responseStats,
  onNavigate,
  onLoadSampleData,
  onComposeForCountry,
  onCloneCampaign,
}) => {
  const [regionFilter, setRegionFilter] = useState<'All' | TradeRegion>('All');
  const [inspectingCampaign, setInspectingCampaign] = useState<CampaignRecord | null>(null);

  const stats = useMemo(() => {
    const validEmails = clients.filter((c) => c.emailValid).length;
    const uniqueCompanies = new Set(clients.map((c) => c.companyName)).size;
    const totalMailsSent = campaigns.reduce((sum, c) => sum + c.sentCount, 0);
    const readiness = clients.length > 0 ? Math.round((validEmails / clients.length) * 100) : 0;
    return { validEmails, uniqueCompanies, totalMailsSent, readiness };
  }, [clients, campaigns]);

  const filteredSegments = useMemo(() => {
    if (regionFilter === 'All') return countrySegments;
    return countrySegments.filter((seg) => seg.region === regionFilter);
  }, [countrySegments, regionFilter]);

  const maxCountryClients = useMemo(
    () => Math.max(1, ...countrySegments.map((s) => s.clients.length)),
    [countrySegments]
  );

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 shadow-xl">
        <div className="absolute -right-16 -top-16 w-72 h-72 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />
        <div className="absolute -left-16 -bottom-16 w-72 h-72 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-emerald-300 mb-4">
              <Ship className="w-3.5 h-3.5" />
              Global Import-Export Outreach Command Center
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
              Upload Excel Once. Segment by Country. Send One Mail to All.
            </h2>
            <p className="text-slate-300 text-sm sm:text-base mt-2.5 leading-relaxed">
              {clients.length > 0
                ? `Active list "${fileName || 'Saved Buyers'}" — ${clients.length} international buyers across ${countrySegments.length} countries auto-saved and ready for outreach.`
                : 'Drop your buyer Excel sheet to automatically group importers by country, pick your export company profile, and launch personalized campaigns in seconds.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={() => onNavigate('excel-hub')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-slate-900 font-semibold text-sm shadow-lg hover:bg-indigo-50 transition-all cursor-pointer"
            >
              <UploadCloud className="w-4 h-4 text-indigo-600" />
              {clients.length > 0 ? 'Manage Buyers / Excel' : 'Upload Excel Sheet'}
            </button>
            {clients.length === 0 ? (
              <button
                onClick={onLoadSampleData}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm shadow-lg shadow-emerald-500/25 transition-all cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Load Demo Buyers (21)
              </button>
            ) : (
              <button
                onClick={() => onNavigate('composer')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-semibold text-sm shadow-lg shadow-emerald-500/25 transition-all cursor-pointer"
              >
                <Send className="w-4 h-4" />
                Write 1 Mail &amp; Send
              </button>
            )}
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Total Clients
            </span>
            <span className="p-2 rounded-xl bg-indigo-50 text-indigo-700" aria-hidden="true">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-slate-900">
              {clients.length}
            </span>
            <span className="text-xs text-slate-600">
              {stats.uniqueCompanies} companies
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Countries Divided
            </span>
            <span className="p-2 rounded-xl bg-emerald-50 text-emerald-700" aria-hidden="true">
              <Globe className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-slate-900">
              {countrySegments.length}
            </span>
            <span className="text-xs text-emerald-700 font-semibold">Auto-segmented</span>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Email Readiness
            </span>
            <span className="p-2 rounded-xl bg-amber-50 text-amber-700" aria-hidden="true">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-slate-900">
              {stats.readiness}%
            </span>
            <span className="text-xs text-slate-600">
              {stats.validEmails} valid emails
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('inbox')}
          className="text-left rounded-2xl bg-white p-5 border border-slate-200/80 shadow-sm hover:shadow-md hover:border-indigo-300 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Buyer Response Rate
            </span>
            <span className="p-2 rounded-xl bg-violet-50 text-violet-700" aria-hidden="true">
              <MailCheck className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-slate-900">
              {responseStats.ratePct}%
            </span>
            <span className="text-xs text-slate-600">
              {responseStats.replied}/{responseStats.sent || stats.totalMailsSent} replied
            </span>
          </div>
        </button>
      </div>

      {/* Main Content Grid */}
      {!isHydrated ? (
        <div className="rounded-3xl border border-slate-200/80 bg-white min-h-[360px]" aria-busy="true" />
      ) : clients.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-white p-10 text-center">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4 animate-float-slow">
            <TrendingUp className="w-8 h-8" />
          </div>
          <h3 className="font-display text-xl font-bold text-slate-900">
            No Buyer Sheet Loaded Yet
          </h3>
          <p className="text-slate-600 text-sm max-w-md mx-auto mt-2">
            Upload your `.xlsx`, `.xls`, or `.csv` client list in the Upload Excel &amp; % page, or click below to explore with 21 realistic international buyers across 7 countries.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              onClick={onLoadSampleData}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-md transition-all cursor-pointer"
            >
              Load Sample Export Buyers
            </button>
            <button
              onClick={() => onNavigate('excel-hub')}
              className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm transition-all cursor-pointer"
            >
              Go to Excel Uploader
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Country Market Breakdown */}
          <div className="xl:col-span-2 rounded-3xl bg-white border border-slate-200/80 shadow-sm p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Country-Wise Market Breakdown
                </h3>
                <p className="text-xs text-slate-500">
                  Click any country to jump straight into writing a personalized campaign for it
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {REGIONS.map((region) => (
                  <button
                    key={region}
                    onClick={() => setRegionFilter(region)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                      regionFilter === region
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {region}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {filteredSegments.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">
                  No countries in {regionFilter} yet.
                </p>
              ) : (
                filteredSegments.map((seg) => {
                  const widthPct = Math.max(
                    10,
                    Math.round((seg.clients.length / maxCountryClients) * 100)
                  );
                  return (
                    <div
                      key={seg.country}
                      onClick={() => onComposeForCountry(seg.country)}
                      className="group p-3.5 rounded-2xl border border-slate-100 hover:border-indigo-200 hover:bg-indigo-50/30 transition-all cursor-pointer"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2.5">
                          <span className="text-2xl leading-none">{seg.flag}</span>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-sm text-slate-900">
                                {seg.country}
                              </span>
                              <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
                                {seg.region}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 mt-0.5">
                              {seg.uniqueCompanies.length} buyer companies •{' '}
                              {seg.topCategories.slice(0, 2).join(', ') || 'General'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <span className="font-display font-bold text-base text-slate-900">
                              {seg.clients.length}
                            </span>
                            <span className="text-xs text-slate-600 ml-1">clients</span>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 group-hover:translate-x-0.5 transition-transform">
                            Mail <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>

                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${seg.accentColor} transition-all duration-500`}
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Recent Campaigns */}
          <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm p-6 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Recent Dispatches
                </h3>
                <p className="text-xs text-slate-600">Click any campaign to inspect or reuse</p>
              </div>
              <button
                onClick={() => onNavigate('composer')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                + New Mail
              </button>
            </div>

            {campaigns.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4 rounded-2xl bg-slate-50 border border-slate-100">
                <Send className="w-8 h-8 text-slate-400 mb-3" />
                <p className="text-sm font-semibold text-slate-700">No campaigns sent yet</p>
                <p className="text-xs text-slate-600 mt-1">
                  Pick a country on the left or open 1-Click Mail Blast to send your first batch.
                </p>
              </div>
            ) : (
              <div className="space-y-3 overflow-y-auto max-h-[420px] pr-1">
                {campaigns.map((camp) => (
                  <div
                    key={camp.id}
                    onClick={() => setInspectingCampaign(camp)}
                    className="p-3.5 rounded-2xl border border-slate-100 bg-slate-50/70 hover:border-indigo-300 hover:bg-indigo-50/30 transition-all cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-indigo-600 truncate">
                        {camp.senderCompanyName}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 shrink-0">
                        {camp.sentCount}/{camp.totalRecipients} Ready
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 mt-1 truncate">
                      {camp.subjectTemplate}
                    </p>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {camp.targetCountries.slice(0, 4).map((country) => (
                        <span
                          key={country}
                          className="text-[10px] px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 font-medium"
                        >
                          {country}
                        </span>
                      ))}
                      {camp.targetCountries.length > 4 && (
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-500">
                          +{camp.targetCountries.length - 4} more
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-2">{camp.createdAt}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Campaign Inspector Modal */}
      {inspectingCampaign && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-base">
                  {inspectingCampaign.senderCompanyName}
                </h3>
                <p className="text-xs text-slate-300">{inspectingCampaign.createdAt}</p>
              </div>
              <button
                onClick={() => setInspectingCampaign(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 text-xs">
                <span className="font-semibold text-slate-500">Subject Template:</span>
                <p className="font-bold text-slate-900 mt-0.5">
                  {inspectingCampaign.subjectTemplate}
                </p>
              </div>

              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-2xl">
                {inspectingCampaign.logs.map((log) => (
                  <div
                    key={log.clientId}
                    className="px-4 py-2.5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-900">
                        {log.flag} {log.companyName}
                      </span>{' '}
                      <span className="text-slate-500">({log.contactName})</span>
                      <p className="text-[11px] text-slate-400">{log.email}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold text-[11px]">
                      {log.sentAt || 'Sent'}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  onClick={() =>
                    downloadDispatchCsv(
                      inspectingCampaign.logs,
                      inspectingCampaign.senderCompanyName
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-indigo-600" />
                  Export Report (.csv)
                </button>

                <button
                  onClick={() => {
                    onCloneCampaign(inspectingCampaign);
                    setInspectingCampaign(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reuse This Campaign
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
