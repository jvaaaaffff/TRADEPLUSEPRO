import React from 'react';
import {
  LayoutDashboard,
  FileSpreadsheet,
  Users,
  Send,
  Inbox,
  Building2,
  Globe2,
  Sparkles,
} from 'lucide-react';
import type { ActiveTab, SenderCompanyProfile } from '../types/trade';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  totalClients: number;
  totalCountries: number;
  activeCompany: SenderCompanyProfile;
  campaignCount: number;
  repliedCount: number;
  unreadInboxCount: number;
  gmailConnected: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  totalClients,
  totalCountries,
  activeCompany,
  campaignCount,
  repliedCount,
  unreadInboxCount,
  gmailConnected,
}) => {
  const navItems: Array<{
    id: ActiveTab;
    label: string;
    shortLabel: string;
    subtitle: string;
    icon: React.ReactNode;
    mobileIcon: React.ReactNode;
    badge?: string;
    mobileDot?: boolean;
  }> = [
    {
      id: 'dashboard',
      label: 'Trade Dashboard',
      shortLabel: 'Home',
      subtitle: 'Analytics & overview',
      icon: <LayoutDashboard className="w-5 h-5" aria-hidden="true" />,
      mobileIcon: <LayoutDashboard className="w-5 h-5" aria-hidden="true" />,
    },
    {
      id: 'excel-hub',
      label: 'Upload Files & %',
      shortLabel: 'Upload',
      subtitle: 'Excel, PDF, Word & % share',
      icon: <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />,
      mobileIcon: <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />,
      badge: totalCountries > 0 ? `${totalCountries} 🌍` : undefined,
    },
    {
      id: 'buyers',
      label: 'Buyers Data',
      shortLabel: 'Buyers',
      subtitle: 'View, sort & edit buyers',
      icon: <Users className="w-5 h-5" aria-hidden="true" />,
      mobileIcon: <Users className="w-5 h-5" aria-hidden="true" />,
      badge: totalClients > 0 ? `${totalClients.toLocaleString()}` : undefined,
    },
    {
      id: 'composer',
      label: '1-Click Mail Blast',
      shortLabel: 'Mail',
      subtitle: 'Write 1 mail, send to many',
      icon: <Send className="w-5 h-5" aria-hidden="true" />,
      mobileIcon: <Send className="w-5 h-5" aria-hidden="true" />,
    },
    {
      id: 'inbox',
      label: 'Connected Inbox',
      shortLabel: 'Inbox',
      subtitle: gmailConnected ? 'Gmail synced & replies' : 'Replies & response %',
      icon: <Inbox className="w-5 h-5" aria-hidden="true" />,
      mobileIcon: <Inbox className="w-5 h-5" aria-hidden="true" />,
      badge:
        unreadInboxCount > 0
          ? `${unreadInboxCount} new`
          : repliedCount > 0
          ? `${repliedCount} 💬`
          : undefined,
      mobileDot: unreadInboxCount > 0,
    },
    {
      id: 'companies',
      label: 'My Companies',
      shortLabel: 'Firm',
      subtitle: 'Profiles, signatures & API',
      icon: <Building2 className="w-5 h-5" aria-hidden="true" />,
      mobileIcon: <Building2 className="w-5 h-5" aria-hidden="true" />,
      badge: campaignCount > 0 ? `${campaignCount} sent` : undefined,
    },
  ];

  return (
    <>
      {/* Compact Sticky Mobile Top Bar (< lg) */}
      <header className="lg:hidden sticky top-0 z-40 bg-slate-950/95 backdrop-blur-md text-white border-b border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-emerald-400 flex items-center justify-center shadow-md shrink-0">
            <Globe2 className="w-5 h-5 text-white" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="font-display font-bold text-base tracking-tight text-white leading-none">
                TradePulse
              </h1>
              <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                PRO
              </span>
            </div>
            <p className="text-[11px] text-slate-300 truncate mt-0.5">
              {navItems.find((n) => n.id === activeTab)?.label}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSelectTab('companies')}
          aria-label={`Switch active company: ${activeCompany.name}`}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-medium text-slate-100 max-w-[160px] shrink-0 cursor-pointer"
        >
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: activeCompany.accentHex }}
          />
          <span className="truncate">{activeCompany.name}</span>
        </button>
      </header>

      {/* Fixed Mobile Bottom Navigation Dock (< lg) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-slate-950/95 backdrop-blur-md border-t border-slate-800 px-1 py-1.5 grid grid-cols-6 gap-0.5 shadow-2xl"
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectTab(item.id)}
              className={`relative flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-[10px] font-semibold transition-colors cursor-pointer min-h-[48px] ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <span className="relative">
                {item.mobileIcon}
                {item.mobileDot && (
                  <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-emerald-400" />
                )}
              </span>
              <span className="mt-1 truncate max-w-full">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Desktop Left Sidebar (>= lg) */}
      <aside className="hidden lg:flex w-72 shrink-0 bg-slate-950 text-white flex-col justify-between border-r border-slate-800/80">
        <div>
          {/* Brand Header */}
          <div className="p-6 border-b border-slate-800/80">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-emerald-400 flex items-center justify-center shadow-lg shadow-indigo-500/30">
                <Globe2 className="w-6 h-6 text-white" aria-hidden="true" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h1 className="font-display font-bold text-lg tracking-tight text-white">
                    TradePulse
                  </h1>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    PRO
                  </span>
                </div>
                <p className="text-xs text-slate-300">Import-Export Mail Studio</p>
              </div>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <nav aria-label="Main navigation" className="p-4 space-y-1.5">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-left transition-all duration-200 group cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/25'
                      : 'text-slate-200 hover:bg-slate-900 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`p-2 rounded-lg transition-colors shrink-0 ${
                        isActive
                          ? 'bg-white/15 text-white'
                          : 'bg-slate-900 text-slate-300 group-hover:text-indigo-300'
                      }`}
                    >
                      {item.icon}
                    </span>
                    <div className="truncate">
                      <div className="font-semibold text-sm leading-tight truncate">
                        {item.label}
                      </div>
                      <div
                        className={`text-[11px] truncate mt-0.5 ${
                          isActive ? 'text-indigo-100' : 'text-slate-400'
                        }`}
                      >
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  {item.badge && (
                    <span
                      className={`ml-2 shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-800 text-slate-200'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Active Sender Company Card */}
        <div className="p-4 border-t border-slate-800/80 space-y-3">
          <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Active Export Identity
              </span>
              <Sparkles className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
            </div>
            <div className="flex items-center gap-2.5">
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: activeCompany.accentHex }}
              />
              <p className="text-sm font-semibold text-white truncate">{activeCompany.name}</p>
            </div>
            <p className="text-xs text-slate-400 truncate mt-1">{activeCompany.senderEmail}</p>
            <button
              type="button"
              onClick={() => onSelectTab('companies')}
              className="mt-3 w-full text-xs font-medium py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
            >
              Switch / Edit Company
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
