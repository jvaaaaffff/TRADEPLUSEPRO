import React, { useMemo, useState } from 'react';
import {
  Inbox,
  Mail,
  Send,
  Flame,
  Clock,
  CheckCircle2,
  RefreshCw,
  Search,
  Sparkles,
  Link2,
  X,
  MessageSquarePlus,
  ExternalLink,
  AlertCircle,
  TrendingUp,
  LogOut,
  ChevronLeft,
} from 'lucide-react';
import type {
  ClientRecord,
  GmailConnectionState,
  MailThread,
  SenderCompanyProfile,
  ThreadStatus,
} from '../types/trade';
import {
  computeResponseAnalytics,
  requestGmailOAuthToken,
  sendViaGmailApi,
  syncLiveGmailMessages,
} from '../utils/gmailUtils';
import { buildGmailComposeUrl } from '../utils/mailUtils';

interface InboxViewProps {
  threads: MailThread[];
  clients: ClientRecord[];
  activeCompany: SenderCompanyProfile;
  connection: GmailConnectionState;
  onUpdateConnection: (next: GmailConnectionState) => void;
  onUpdateThreads: (next: MailThread[]) => void;
  onSimulateReplies: () => void;
  onGoToComposer: () => void;
}

type InboxFilter = 'all' | 'replied' | 'awaiting_reply' | 'hot_lead';

export const InboxView: React.FC<InboxViewProps> = ({
  threads,
  clients,
  activeCompany,
  connection,
  onUpdateConnection,
  onUpdateThreads,
  onSimulateReplies,
  onGoToComposer,
}) => {
  const [filterMode, setFilterMode] = useState<InboxFilter>('all');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(
    threads[0]?.id ?? null
  );

  const [replyText, setReplyText] = useState('');
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [clientIdInput, setClientIdInput] = useState(connection.googleClientId || '');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [manualReplyOpen, setManualReplyOpen] = useState(false);
  const [manualReplyText, setManualReplyText] = useState('');
  const [mobileShowDetail, setMobileShowDetail] = useState(false);

  const analytics = useMemo(() => computeResponseAnalytics(threads), [threads]);

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return threads.filter((t) => {
      if (filterMode === 'replied' && t.status === 'awaiting_reply') return false;
      if (filterMode === 'awaiting_reply' && t.status !== 'awaiting_reply') return false;
      if (filterMode === 'hot_lead' && t.status !== 'hot_lead') return false;
      if (countryFilter !== 'ALL' && t.country !== countryFilter) return false;
      if (!q) return true;
      return (
        t.companyName.toLowerCase().includes(q) ||
        t.buyerName.toLowerCase().includes(q) ||
        t.buyerEmail.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.country.toLowerCase().includes(q)
      );
    });
  }, [threads, filterMode, countryFilter, searchQuery]);

  const activeThread = useMemo(
    () =>
      filteredThreads.find((t) => t.id === selectedThreadId) ??
      filteredThreads[0] ??
      null,
    [filteredThreads, selectedThreadId]
  );

  const handleSelectThread = (thread: MailThread) => {
    setSelectedThreadId(thread.id);
    setMobileShowDetail(true);
    if (thread.unreadCount > 0) {
      onUpdateThreads(
        threads.map((t) =>
          t.id === thread.id
            ? {
                ...t,
                unreadCount: 0,
                messages: t.messages.map((m) => ({ ...m, isUnread: false })),
              }
            : t
        )
      );
    }
  };

  const handleConnectDemo = () => {
    setSyncError(null);
    onUpdateConnection({
      ...connection,
      connected: true,
      mode: 'demo',
      emailAddress: activeCompany.senderEmail,
      lastSyncedAt: new Date().toLocaleTimeString(),
    });
    setConnectModalOpen(false);
    if (threads.length === 0 || analytics.totalReplied === 0) {
      onSimulateReplies();
    }
  };

  const handleConnectLiveGmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientIdInput.trim()) {
      setSyncError('Please enter your Google OAuth Web Client ID.');
      return;
    }
    setSyncError(null);
    setIsSyncing(true);
    try {
      const { accessToken, email } = await requestGmailOAuthToken(clientIdInput);
      const synced = await syncLiveGmailMessages(accessToken, clients, threads);
      onUpdateThreads(synced);
      onUpdateConnection({
        connected: true,
        mode: 'live_gmail',
        emailAddress: email,
        googleClientId: clientIdInput.trim(),
        accessToken,
        lastSyncedAt: new Date().toLocaleTimeString(),
      });
      setConnectModalOpen(false);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Unable to connect Gmail.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSyncNow = async () => {
    if (connection.mode === 'live_gmail' && connection.accessToken) {
      setIsSyncing(true);
      setSyncError(null);
      try {
        const synced = await syncLiveGmailMessages(
          connection.accessToken,
          clients,
          threads
        );
        onUpdateThreads(synced);
        onUpdateConnection({
          ...connection,
          lastSyncedAt: new Date().toLocaleTimeString(),
        });
      } catch (err) {
        setSyncError(err instanceof Error ? err.message : 'Sync failed.');
      } finally {
        setIsSyncing(false);
      }
    } else {
      onSimulateReplies();
      onUpdateConnection({
        ...connection,
        connected: true,
        mode: 'demo',
        emailAddress: connection.emailAddress || activeCompany.senderEmail,
        lastSyncedAt: new Date().toLocaleTimeString(),
      });
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !replyText.trim()) return;

    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const subjectLine = activeThread.subject.startsWith('Re:')
      ? activeThread.subject
      : `Re: ${activeThread.subject}`;

    if (connection.mode === 'live_gmail' && connection.accessToken) {
      try {
        await sendViaGmailApi(
          connection.accessToken,
          activeThread.buyerEmail,
          subjectLine,
          replyText.trim()
        );
      } catch (err) {
        setSyncError(err instanceof Error ? err.message : 'Gmail send failed.');
        return;
      }
    }

    onUpdateThreads(
      threads.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              lastUpdated: nowLabel,
              messages: [
                ...t.messages,
                {
                  id: `out-${Date.now()}`,
                  senderName: `${activeCompany.senderName} (${activeCompany.name})`,
                  senderEmail: connection.emailAddress || activeCompany.senderEmail,
                  toEmail: activeThread.buyerEmail,
                  subject: subjectLine,
                  body: replyText.trim(),
                  timestamp: nowLabel,
                  direction: 'outbound',
                },
              ],
            }
          : t
      )
    );
    setReplyText('');
  };

  const handleLogManualReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !manualReplyText.trim()) return;
    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    onUpdateThreads(
      threads.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              status: 'replied',
              lastUpdated: nowLabel,
              messages: [
                ...t.messages,
                {
                  id: `in-manual-${Date.now()}`,
                  senderName: `${activeThread.buyerName} (${activeThread.companyName})`,
                  senderEmail: activeThread.buyerEmail,
                  toEmail: activeCompany.senderEmail,
                  subject: `Re: ${activeThread.subject}`,
                  body: manualReplyText.trim(),
                  timestamp: nowLabel,
                  direction: 'inbound',
                },
              ],
            }
          : t
      )
    );
    setManualReplyText('');
    setManualReplyOpen(false);
  };

  const updateThreadStatus = (threadId: string, status: ThreadStatus) => {
    onUpdateThreads(
      threads.map((t) => (t.id === threadId ? { ...t, status } : t))
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Gmail Connection Header */}
      <div className="rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-5 sm:p-6 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
            <Mail className="w-6 h-6 text-emerald-300" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-bold">
                Connected Mail &amp; Buyer Response Tracker
              </h2>
              {connection.connected ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[11px] font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {connection.mode === 'live_gmail'
                    ? `Live Gmail: ${connection.emailAddress}`
                    : `Demo Inbox Sync (${connection.emailAddress || activeCompany.senderEmail})`}
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-200 text-[11px] font-semibold">
                  Not Connected Yet
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              See every mail sent to buyers, calculate exact reply rates per country, and read/reply inside one unified Gmail-style inbox.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={handleSyncNow}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold shadow-md transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            {connection.mode === 'live_gmail' ? 'Sync Gmail Now' : 'Simulate Buyer Replies'}
          </button>

          <button
            onClick={() => setConnectModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            {connection.connected ? 'Gmail Settings' : 'Connect Gmail'}
          </button>
        </div>
      </div>

      {syncError && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 flex items-center gap-2.5 text-xs text-rose-800 font-medium">
          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
          <span>{syncError}</span>
        </div>
      )}

      {/* Response Calculator KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
            <span>Total Mails Sent</span>
            <Send className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-slate-900">
              {analytics.totalSent}
            </span>
            <span className="text-xs text-slate-500">buyers contacted</span>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
            <span>Responses Received</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-emerald-600">
              {analytics.totalReplied}
            </span>
            <span className="text-xs text-slate-500">
              {analytics.awaitingReply} awaiting reply
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
            <span>Response Rate</span>
            <TrendingUp className="w-4 h-4 text-violet-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-slate-900">
              {analytics.responseRatePct}%
            </span>
            <span className="text-xs text-violet-600 font-semibold">
              ({analytics.totalReplied}/{analytics.totalSent})
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-500"
              style={{ width: `${Math.min(100, analytics.responseRatePct)}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
            <span>Hot Leads (PI / Quote)</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-amber-600">
              {analytics.hotLeads}
            </span>
            <span className="text-xs text-slate-500">ready for follow-up</span>
          </div>
        </div>
      </div>

      {/* Country-Wise Response Breakdown Strip */}
      {analytics.byCountry.length > 0 && (
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Country Response Calculator (Click to filter inbox)
            </span>
            {countryFilter !== 'ALL' && (
              <button
                onClick={() => setCountryFilter('ALL')}
                className="text-xs font-semibold text-indigo-600 cursor-pointer"
              >
                Show All Countries
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {analytics.byCountry.map((stat) => {
              const active = countryFilter === stat.country;
              return (
                <button
                  key={stat.country}
                  onClick={() => setCountryFilter(active ? 'ALL' : stat.country)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-indigo-300'
                  }`}
                >
                  <span>{stat.flag}</span>
                  <span>{stat.country}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                      active
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {stat.replied}/{stat.sent} ({stat.ratePct}%)
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Gmail-Style 2-Pane Inbox */}
      {threads.length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center shadow-xs">
          <Inbox className="w-12 h-12 text-indigo-400 mx-auto mb-3" />
          <h3 className="font-display text-lg font-bold text-slate-900">
            Your Connected Mail Inbox is Ready
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto mt-1.5">
            Send a campaign from <strong>1-Click Mail Blast</strong> or click{' '}
            <strong>Simulate Buyer Replies</strong> / <strong>Connect Gmail</strong> above to view all sent mails &amp; buyer replies here.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              onClick={onGoToComposer}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
            >
              Send First Campaign
            </button>
            <button
              onClick={handleConnectDemo}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
            >
              Load Sample Inbox &amp; Replies
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[520px]">
          {/* Left Thread List */}
          <div
            className={`lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-200 flex-col ${
              mobileShowDetail ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div className="p-4 border-b border-slate-100 space-y-3 bg-slate-50/70">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all' as const, label: `All (${threads.length})` },
                  { id: 'replied' as const, label: `Replied (${analytics.totalReplied})` },
                  { id: 'awaiting_reply' as const, label: `Sent (${analytics.awaitingReply})` },
                  { id: 'hot_lead' as const, label: `Hot (${analytics.hotLeads})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setFilterMode(tab.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      filterMode === tab.id
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  aria-label="Search inbox threads"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search company, buyer, subject..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="divide-y divide-slate-100 overflow-y-auto max-h-[520px] flex-1">
              {filteredThreads.length === 0 ? (
                <p className="text-xs text-slate-400 p-8 text-center">
                  No mail threads match this filter.
                </p>
              ) : (
                filteredThreads.map((thread) => {
                  const isSelected = activeThread?.id === thread.id;
                  const lastMsg = thread.messages[thread.messages.length - 1];
                  return (
                    <div
                      key={thread.id}
                      onClick={() => handleSelectThread(thread)}
                      className={`p-4 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-indigo-50/80 border-l-4 border-l-indigo-600'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {thread.unreadCount > 0 && (
                            <span className="w-2 h-2 rounded-full bg-indigo-600 shrink-0" />
                          )}
                          <span className="text-base leading-none">{thread.flag}</span>
                          <span className="font-bold text-xs text-slate-900 truncate">
                            {thread.companyName}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-600 shrink-0">
                          {thread.lastUpdated}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-1">
                        <p className="text-xs font-semibold text-slate-800 truncate">
                          {thread.subject}
                        </p>
                        {thread.status === 'hot_lead' && (
                          <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                            🔥 Hot Lead
                          </span>
                        )}
                        {thread.status === 'replied' && (
                          <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                            Replied
                          </span>
                        )}
                        {thread.status === 'awaiting_reply' && (
                          <span className="shrink-0 text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                            Awaiting
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-600 mt-1 line-clamp-1">
                        {lastMsg?.body.replace(/\s+/g, ' ')}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Conversation Thread & Inline Reply */}
          <div
            className={`lg:col-span-7 flex-col justify-between bg-slate-50/40 ${
              mobileShowDetail ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {activeThread ? (
              <>
                {/* Mobile Back Bar (< lg) */}
                <div className="lg:hidden px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setMobileShowDetail(false)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Back to Inbox Threads
                  </button>
                  <span className="text-[11px] font-semibold text-slate-600">
                    {activeThread.flag} {activeThread.country}
                  </span>
                </div>

                {/* Thread Header */}
                <div className="p-5 bg-white border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{activeThread.flag}</span>
                      <h3 className="font-display font-bold text-base text-slate-900 truncate">
                        {activeThread.companyName}
                      </h3>
                      <span className="text-[11px] px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-semibold">
                        {activeThread.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {activeThread.buyerName} &lt;{activeThread.buyerEmail}&gt; • {activeThread.country}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => updateThreadStatus(activeThread.id, 'hot_lead')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                        activeThread.status === 'hot_lead'
                          ? 'bg-amber-500 text-white border-amber-500'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-amber-50'
                      }`}
                    >
                      🔥 Hot Lead
                    </button>
                    <button
                      onClick={() => setManualReplyOpen((p) => !p)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                    >
                      <MessageSquarePlus className="w-3 h-3 text-emerald-600" />
                      Log Buyer Reply
                    </button>
                  </div>
                </div>

                {/* Messages Timeline */}
                <div className="p-5 space-y-4 overflow-y-auto max-h-[340px] flex-1">
                  {activeThread.messages.map((msg) => {
                    const isInbound = msg.direction === 'inbound';
                    return (
                      <div
                        key={msg.id}
                        className={`rounded-2xl p-4 border shadow-2xs ${
                          isInbound
                            ? 'bg-white border-emerald-200 ml-0 mr-4 sm:mr-10'
                            : 'bg-indigo-50/70 border-indigo-200 ml-4 sm:ml-10 mr-0'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs font-bold text-slate-900">
                            {isInbound ? `📩 ${msg.senderName}` : `📤 ${msg.senderName}`}
                          </span>
                          <span className="text-[11px] text-slate-400 flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {msg.timestamp}
                          </span>
                        </div>
                        <p className="text-xs sm:text-[13px] text-slate-700 whitespace-pre-wrap leading-relaxed">
                          {msg.body}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Optional Log Manual Reply Box */}
                {manualReplyOpen && (
                  <form
                    onSubmit={handleLogManualReply}
                    className="mx-5 mb-3 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
                      <span>Record Buyer Reply (Updates Response Rate %)</span>
                      <button
                        type="button"
                        onClick={() => setManualReplyOpen(false)}
                        className="text-emerald-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      required
                      value={manualReplyText}
                      onChange={(e) => setManualReplyText(e.target.value)}
                      placeholder="Paste buyer's reply or note (e.g., Requested Proforma Invoice for 1x40ft container)..."
                      className="w-full rounded-xl border border-emerald-200 bg-white p-2.5 text-xs focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Save Reply to Thread
                    </button>
                  </form>
                )}

                {/* Inline Reply Composer */}
                <form
                  onSubmit={handleSendReply}
                  className="p-4 bg-white border-t border-slate-200 space-y-2.5"
                >
                  <textarea
                    rows={3}
                    aria-label="Reply message body"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={`Reply to ${activeThread.buyerName} (${activeThread.buyerEmail})...`}
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <a
                      href={buildGmailComposeUrl(
                        activeThread.buyerEmail,
                        `Re: ${activeThread.subject}`,
                        replyText
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open Reply in Gmail Web
                    </a>

                    <button
                      type="submit"
                      disabled={!replyText.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold shadow-sm cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {connection.mode === 'live_gmail' ? 'Send via Gmail API' : 'Send Reply'}
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-400 p-8">
                Select a conversation thread to view &amp; reply.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Connect Gmail Modal */}
      {connectModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Mail className="w-5 h-5 text-emerald-400" />
                <h3 className="font-display font-bold text-base">
                  Connect Your Mail / Gmail Account
                </h3>
              </div>
              <button
                onClick={() => setConnectModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Instant Demo Mode Card */}
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-emerald-600" />
                    Option 1: Instant Demo Inbox &amp; Reply Tracker
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-900">
                    1-Click
                  </span>
                </div>
                <p className="text-xs text-emerald-800 leading-relaxed">
                  Test the full Gmail-style inbox and automatic Sent vs. Replied response rate calculator immediately using your buyer list — no Google Cloud setup needed.
                </p>
                <button
                  type="button"
                  onClick={handleConnectDemo}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  Activate Demo Connected Inbox
                </button>
              </div>

              {/* Live Google Gmail OAuth Card */}
              <form
                onSubmit={handleConnectLiveGmail}
                className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3"
              >
                <div>
                  <span className="text-xs font-bold text-slate-900">
                    Option 2: Live Google Gmail Account (OAuth 2.0)
                  </span>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Paste your Google Cloud OAuth 2.0 Web Client ID (with `gmail.readonly` &amp; `gmail.send` enabled for your localhost origin) to sync real inbox threads and send replies live.
                  </p>
                </div>

                <input
                  type="text"
                  value={clientIdInput}
                  onChange={(e) => setClientIdInput(e.target.value)}
                  placeholder="1234567890-xxxx.apps.googleusercontent.com"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                />

                <div className="flex items-center justify-between gap-2">
                  {connection.connected && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateConnection({
                          connected: false,
                          mode: 'disconnected',
                          emailAddress: '',
                          googleClientId: connection.googleClientId,
                        });
                        setConnectModalOpen(false);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Disconnect
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={isSyncing}
                    className="ml-auto px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                  >
                    {isSyncing ? 'Connecting...' : 'Sign in with Google & Sync'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
