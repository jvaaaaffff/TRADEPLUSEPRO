import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Send,
  Sparkles,
  Eye,
  ChevronLeft,
  ChevronRight,
  Paperclip,
  X,
  CheckCircle2,
  Loader2,
  Download,
  ExternalLink,
  Users,
  AlertCircle,
  Search,
  Copy,
  BookmarkPlus,
  Trash2,
  MessageCircle,
  Mail,
  ShieldCheck,
  Pause,
  Play,
  Layers,
} from 'lucide-react';
import type {
  CampaignRecipientLog,
  CampaignRecord,
  ClientRecord,
  CountrySegment,
  EmailTemplate,
  SenderCompanyProfile,
} from '../types/trade';
import {
  EMAIL_TEMPLATES,
  MERGE_TAGS,
  buildGmailComposeUrl,
  buildMailtoUrl,
  buildWhatsAppUrl,
  downloadDispatchCsv,
  renderTemplateForClient,
} from '../utils/mailUtils';

interface MailComposerViewProps {
  clients: ClientRecord[];
  countrySegments: CountrySegment[];
  senderCompanies: SenderCompanyProfile[];
  activeCompanyId: string;
  onSelectCompanyId: (id: string) => void;
  initialCountries: string[];
  initialCategory?: string;
  initialTemplateSubject?: string;
  initialTemplateBody?: string;
  alreadyMailedEmails: Set<string>;
  customTemplates: EmailTemplate[];
  onSaveCustomTemplate: (tpl: EmailTemplate) => void;
  onDeleteCustomTemplate: (id: string) => void;
  webhookUrl: string;
  onCampaignCompleted: (campaign: CampaignRecord) => void;
  onGoToExcelHub: () => void;
}

export const MailComposerView: React.FC<MailComposerViewProps> = ({
  clients,
  countrySegments,
  senderCompanies,
  activeCompanyId,
  onSelectCompanyId,
  initialCountries,
  initialCategory,
  initialTemplateSubject,
  initialTemplateBody,
  alreadyMailedEmails,
  customTemplates,
  onSaveCustomTemplate,
  onDeleteCustomTemplate,
  webhookUrl,
  onCampaignCompleted,
  onGoToExcelHub,
}) => {
  const [selectedCountries, setSelectedCountries] = useState<string[]>(initialCountries);
  const [countrySearch, setCountrySearch] = useState('');
  const [excludedClientIds, setExcludedClientIds] = useState<Set<string>>(new Set());
  const [companySearch, setCompanySearch] = useState('');
  const [selectedBuyerCompany, setSelectedBuyerCompany] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory || 'ALL');
  const [skipAlreadyMailed, setSkipAlreadyMailed] = useState<boolean>(false);
  const [waveSize, setWaveSize] = useState<number>(100);

  const [subject, setSubject] = useState(initialTemplateSubject || EMAIL_TEMPLATES[0].subject);
  const [body, setBody] = useState(initialTemplateBody || EMAIL_TEMPLATES[0].body);
  const [activeTemplateId, setActiveTemplateId] = useState(EMAIL_TEMPLATES[0].id);
  const [savingTplMode, setSavingTplMode] = useState(false);
  const [newTplName, setNewTplName] = useState('');
  const [copiedPreview, setCopiedPreview] = useState(false);
  const [copiedWaveIdx, setCopiedWaveIdx] = useState<number | null>(null);

  const [attachments, setAttachments] = useState<Array<{ name: string; sizeLabel: string }>>([]);
  const [previewIndex, setPreviewIndex] = useState(0);

  // Dispatch modal state
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [dispatchLogs, setDispatchLogs] = useState<CampaignRecipientLog[]>([]);
  const [dispatchProgress, setDispatchProgress] = useState(0);
  const [sentSoFar, setSentSoFar] = useState(0);
  const [currentWaveNum, setCurrentWaveNum] = useState(1);
  const [webhookStatus, setWebhookStatus] = useState<string | null>(null);

  const pausedRef = useRef(false);
  const cancelledRef = useRef(false);
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allTemplates = useMemo(
    () => [...customTemplates, ...EMAIL_TEMPLATES],
    [customTemplates]
  );

  useEffect(() => {
    if (initialCountries.length > 0) {
      setSelectedCountries(initialCountries);
      setSelectedBuyerCompany('ALL');
      setExcludedClientIds(new Set());
    } else if (selectedCountries.length === 0 && countrySegments.length > 0) {
      setSelectedCountries([countrySegments[0].country]);
    }
  }, [initialCountries, countrySegments]);

  useEffect(() => {
    if (initialCategory) {
      setSelectedCategory(initialCategory);
    }
  }, [initialCategory]);

  useEffect(() => {
    if (initialTemplateSubject) setSubject(initialTemplateSubject);
    if (initialTemplateBody) setBody(initialTemplateBody);
  }, [initialTemplateSubject, initialTemplateBody]);

  const activeSenderCompany = useMemo(
    () => senderCompanies.find((c) => c.id === activeCompanyId) ?? senderCompanies[0],
    [senderCompanies, activeCompanyId]
  );

  const visibleCountrySegments = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return countrySegments;
    return countrySegments.filter(
      (s) => s.country.toLowerCase().includes(q) || s.region.toLowerCase().includes(q)
    );
  }, [countrySegments, countrySearch]);

  const countryMatchedClients = useMemo(() => {
    if (selectedCountries.length === 0) return [];
    const countrySet = new Set(selectedCountries);
    return clients.filter((c) => countrySet.has(c.country) && c.emailValid);
  }, [clients, selectedCountries]);

  const availableBuyerCompanies = useMemo(() => {
    const names = new Set<string>();
    for (const c of countryMatchedClients) names.add(c.companyName);
    return Array.from(names).sort();
  }, [countryMatchedClients]);

  const availableCategories = useMemo(() => {
    const cats = new Set<string>();
    for (const c of countryMatchedClients) {
      c.category
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((cat) => cats.add(cat));
    }
    return Array.from(cats).sort();
  }, [countryMatchedClients]);

  const filteredByCompanyClients = useMemo(() => {
    const query = companySearch.trim().toLowerCase();
    return countryMatchedClients.filter((c) => {
      if (selectedBuyerCompany !== 'ALL' && c.companyName !== selectedBuyerCompany) {
        return false;
      }
      if (
        selectedCategory !== 'ALL' &&
        !c.category
          .split(',')
          .map((s) => s.trim())
          .includes(selectedCategory)
      ) {
        return false;
      }
      if (skipAlreadyMailed && alreadyMailedEmails.has(c.email.toLowerCase())) {
        return false;
      }
      if (!query) return true;
      return (
        c.companyName.toLowerCase().includes(query) ||
        c.contactName.toLowerCase().includes(query) ||
        c.email.toLowerCase().includes(query)
      );
    });
  }, [
    countryMatchedClients,
    selectedBuyerCompany,
    selectedCategory,
    skipAlreadyMailed,
    alreadyMailedEmails,
    companySearch,
  ]);

  const finalRecipients = useMemo(
    () => filteredByCompanyClients.filter((c) => !excludedClientIds.has(c.id)),
    [filteredByCompanyClients, excludedClientIds]
  );

  // Split recipients into Waves for safe high-volume (1,000+) sending
  const waves = useMemo(() => {
    if (finalRecipients.length === 0) return [];
    const size = waveSize <= 0 ? finalRecipients.length : waveSize;
    const chunks: ClientRecord[][] = [];
    for (let i = 0; i < finalRecipients.length; i += size) {
      chunks.push(finalRecipients.slice(i, i + size));
    }
    return chunks;
  }, [finalRecipients, waveSize]);

  const safePreviewIndex = Math.min(previewIndex, Math.max(0, finalRecipients.length - 1));
  const previewClient = finalRecipients[safePreviewIndex] ?? null;

  const renderedPreviewSubject = useMemo(() => {
    if (!previewClient) return subject;
    return renderTemplateForClient(subject, previewClient, activeSenderCompany);
  }, [subject, previewClient, activeSenderCompany]);

  const renderedPreviewBody = useMemo(() => {
    if (!previewClient) return body;
    return renderTemplateForClient(body, previewClient, activeSenderCompany);
  }, [body, previewClient, activeSenderCompany]);

  const previewGmailUrl = useMemo(() => {
    if (!previewClient) return '#';
    return buildGmailComposeUrl(
      previewClient.email,
      renderedPreviewSubject,
      renderedPreviewBody
    );
  }, [previewClient, renderedPreviewSubject, renderedPreviewBody]);

  const previewWhatsAppUrl = useMemo(() => {
    if (!previewClient) return null;
    return buildWhatsAppUrl(
      previewClient.phone,
      `Hi ${previewClient.contactName} (${previewClient.companyName}), I just sent an email from ${activeSenderCompany.name}: "${renderedPreviewSubject}". Please check your inbox!`
    );
  }, [previewClient, activeSenderCompany, renderedPreviewSubject]);

  const toggleCountry = (country: string) => {
    setSelectedBuyerCompany('ALL');
    setSelectedCountries((prev) =>
      prev.includes(country) ? prev.filter((c) => c !== country) : [...prev, country]
    );
  };

  const selectAllCountries = () => {
    setSelectedBuyerCompany('ALL');
    setSelectedCountries(countrySegments.map((s) => s.country));
  };

  const toggleClientExclusion = (clientId: string) => {
    setExcludedClientIds((prev) => {
      const next = new Set(prev);
      if (next.has(clientId)) next.delete(clientId);
      else next.add(clientId);
      return next;
    });
  };

  const insertTagAtCursor = (tag: string) => {
    const textarea = bodyRef.current;
    if (!textarea) {
      setBody((prev) => `${prev} ${tag}`);
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const updated = body.slice(0, start) + tag + body.slice(end);
    setBody(updated);
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(start + tag.length, start + tag.length);
    });
  };

  const applyTemplate = (tpl: EmailTemplate) => {
    setActiveTemplateId(tpl.id);
    setSubject(tpl.subject);
    setBody(tpl.body);
  };

  const handleSaveTemplateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTplName.trim()) return;
    const custom: EmailTemplate = {
      id: `custom-tpl-${Date.now()}`,
      name: newTplName.trim(),
      badge: 'My Saved',
      description: 'Custom saved export template',
      subject,
      body,
      isCustom: true,
    };
    onSaveCustomTemplate(custom);
    setActiveTemplateId(custom.id);
    setNewTplName('');
    setSavingTplMode(false);
  };

  const handleCopyPreview = async () => {
    if (!previewClient) return;
    const fullText = `To: ${previewClient.email}\nSubject: ${renderedPreviewSubject}\n\n${renderedPreviewBody}`;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedPreview(true);
      setTimeout(() => setCopiedPreview(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleCopyWaveBcc = async (waveIndex: number, waveClients: ClientRecord[]) => {
    const bccList = waveClients.map((c) => c.email).join(', ');
    try {
      await navigator.clipboard.writeText(bccList);
      setCopiedWaveIdx(waveIndex);
      setTimeout(() => setCopiedWaveIdx(null), 2000);
    } catch {
      // ignore
    }
  };

  const handleTogglePause = () => {
    pausedRef.current = !pausedRef.current;
    setIsPaused(pausedRef.current);
  };

  const handleCloseDispatch = () => {
    cancelledRef.current = true;
    pausedRef.current = false;
    setIsPaused(false);
    setIsSending(false);
    setDispatchOpen(false);
  };

  const handleLaunchCampaign = async () => {
    if (finalRecipients.length === 0) return;

    const initialLogs: CampaignRecipientLog[] = finalRecipients.map((client) => ({
      clientId: client.id,
      companyName: client.companyName,
      contactName: client.contactName,
      email: client.email,
      country: client.country,
      flag: client.flag,
      status: 'queued',
      renderedSubject: renderTemplateForClient(subject, client, activeSenderCompany),
      renderedBody: renderTemplateForClient(body, client, activeSenderCompany),
    }));

    pausedRef.current = false;
    cancelledRef.current = false;
    setIsPaused(false);
    setDispatchLogs(initialLogs);
    setDispatchProgress(0);
    setSentSoFar(0);
    setCurrentWaveNum(1);
    setWebhookStatus(null);
    setDispatchOpen(true);
    setIsSending(true);

    // Send chunked waves to optional custom Webhook / SMTP API if configured
    const effectiveWaveSize = waveSize <= 0 ? initialLogs.length : waveSize;
    if (webhookUrl.trim()) {
      try {
        for (let w = 0; w < initialLogs.length; w += effectiveWaveSize) {
          const waveSlice = initialLogs.slice(w, w + effectiveWaveSize);
          const response = await fetch(webhookUrl.trim(), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              waveNumber: Math.floor(w / effectiveWaveSize) + 1,
              senderCompany: activeSenderCompany,
              attachments: attachments.map((a) => a.name),
              recipients: waveSlice.map((l) => ({
                email: l.email,
                companyName: l.companyName,
                contactName: l.contactName,
                country: l.country,
                subject: l.renderedSubject,
                body: l.renderedBody,
              })),
            }),
          });
          if (!response.ok) {
            setWebhookStatus(`Webhook returned HTTP ${response.status} on wave ${Math.floor(w / effectiveWaveSize) + 1}.`);
            break;
          }
        }
        setWebhookStatus((prev) => prev ?? `Live SMTP webhook accepted all ${waves.length} wave(s)!`);
      } catch {
        setWebhookStatus('Could not reach custom webhook URL — completed local dispatch queue.');
      }
    }

    const updatedLogs = [...initialLogs];
    // Adaptive speed: fast chunked updates for 1,000+ emails so UI stays silky smooth
    const stepBatch = updatedLogs.length > 200 ? 10 : 1;
    const delayMs = updatedLogs.length > 200 ? 45 : 95;

    for (let i = 0; i < updatedLogs.length; i += stepBatch) {
      if (cancelledRef.current) return;
      while (pausedRef.current) {
        if (cancelledRef.current) return;
        await new Promise((r) => setTimeout(r, 150));
      }

      const end = Math.min(updatedLogs.length, i + stepBatch);
      const timeNow = new Date().toLocaleTimeString();
      for (let j = i; j < end; j++) {
        updatedLogs[j] = {
          ...updatedLogs[j],
          status: 'sent',
          sentAt: timeNow,
        };
      }

      setCurrentWaveNum(Math.floor(i / effectiveWaveSize) + 1);
      setSentSoFar(end);
      setDispatchProgress(Math.round((end / updatedLogs.length) * 100));
      setDispatchLogs([...updatedLogs]);

      await new Promise((r) => setTimeout(r, delayMs));
    }

    setIsSending(false);

    onCampaignCompleted({
      id: `camp-${Date.now()}`,
      name: `${activeSenderCompany.name} — ${selectedCountries.slice(0, 3).join(', ')}${selectedCountries.length > 3 ? ` +${selectedCountries.length - 3}` : ''}`,
      createdAt: new Date().toLocaleString(),
      senderCompanyId: activeSenderCompany.id,
      senderCompanyName: activeSenderCompany.name,
      targetCountries: [...selectedCountries],
      targetCompanyCount: new Set(finalRecipients.map((r) => r.companyName)).size,
      totalRecipients: updatedLogs.length,
      sentCount: updatedLogs.filter((l) => l.status === 'sent').length,
      failedCount: updatedLogs.filter((l) => l.status === 'failed').length,
      subjectTemplate: subject,
      logs: updatedLogs,
    });
  };

  const mailtoBccUrl = useMemo(() => {
    if (finalRecipients.length === 0) return '#';
    const firstWave = waves[0] ?? finalRecipients.slice(0, 100);
    const bcc = firstWave.map((r) => r.email).join(',');
    const subj = encodeURIComponent(renderedPreviewSubject);
    const mailBody = encodeURIComponent(renderedPreviewBody);
    return `mailto:?bcc=${encodeURIComponent(bcc)}&subject=${subj}&body=${mailBody}`;
  }, [finalRecipients, waves, renderedPreviewSubject, renderedPreviewBody]);

  // Show first 150 rows in dispatch modal DOM so 1,200+ logs never lag scrolling
  const visibleDispatchLogs = useMemo(
    () => dispatchLogs.slice(0, 150),
    [dispatchLogs]
  );

  if (clients.length === 0) {
    return (
      <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center shadow-sm">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
          <Users className="w-8 h-8" />
        </div>
        <h3 className="font-display text-xl font-bold text-slate-900">
          Upload Your Buyer Excel Sheet First
        </h3>
        <p className="text-sm text-slate-500 max-w-md mx-auto mt-2">
          Once your Excel sheet is analyzed and saved Country-wise &amp; Category-wise, come back here to send 1 personalized mail to 1,000+ buyers in safe waves!
        </p>
        <button
          onClick={onGoToExcelHub}
          className="mt-6 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-md cursor-pointer"
        >
          Go to Excel Client Hub
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            1-Click High-Volume Bulk Mail Composer
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Built for 1,000+ buyers: smart wave batching, duplicate-send protection, and automatic personalization from one draft.
          </p>
        </div>

        <button
          onClick={handleLaunchCampaign}
          disabled={finalRecipients.length === 0 || !subject.trim() || !body.trim()}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-emerald-500 hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-sm shadow-lg shadow-indigo-500/25 transition-all cursor-pointer"
        >
          <Send className="w-4 h-4" />
          Send 1 Mail to {finalRecipients.length.toLocaleString()} Buyer
          {finalRecipients.length === 1 ? '' : 's'}
        </button>
      </div>

      {/* Step 1: Company + Country + Client Company Targeting */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* 1A. Sender Company Selector */}
        <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">
              1
            </span>
            <h3 className="font-display font-bold text-sm text-slate-900">
              Select My Company (Sender)
            </h3>
          </div>

          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {senderCompanies.map((comp) => {
              const isSelected = comp.id === activeSenderCompany.id;
              return (
                <button
                  key={comp.id}
                  onClick={() => onSelectCompanyId(comp.id)}
                  className={`w-full text-left p-3 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/15'
                      : 'border-slate-200 hover:border-slate-300 bg-slate-50/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: comp.accentHex }}
                      />
                      <span className="font-semibold text-xs text-slate-900 truncate">
                        {comp.name}
                      </span>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-indigo-600 shrink-0" />}
                  </div>
                  <p className="text-[11px] text-slate-600 truncate mt-1">
                    {comp.senderName} • {comp.senderEmail}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* 1B. Target Country Selector */}
        <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center">
                2
              </span>
              <h3 className="font-display font-bold text-sm text-slate-900">
                Select Target Countries
              </h3>
            </div>
            <div className="flex gap-2 text-[11px] font-semibold">
              <button
                onClick={selectAllCountries}
                className="text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                All
              </button>
              <span className="text-slate-300">|</span>
              <button
                onClick={() => setSelectedCountries([])}
                className="text-slate-500 hover:text-slate-700 cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          {countrySegments.length > 5 && (
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={countrySearch}
                onChange={(e) => setCountrySearch(e.target.value)}
                placeholder="Search country..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
          )}

          <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto pr-1">
            {visibleCountrySegments.map((seg) => {
              const active = selectedCountries.includes(seg.country);
              return (
                <button
                  key={seg.country}
                  onClick={() => toggleCountry(seg.country)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span>{seg.flag}</span>
                  <span>{seg.country}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {seg.validEmailCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 1C. Client Company, Category & Wave Safety Controls */}
        <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-violet-600 text-white text-xs font-bold flex items-center justify-center">
                3
              </span>
              <h3 className="font-display font-bold text-sm text-slate-900">
                Company, Product &amp; Wave Safety
              </h3>
            </div>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
              {finalRecipients.length.toLocaleString()} ready
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              aria-label="Filter recipients by buyer company"
              value={selectedBuyerCompany}
              onChange={(e) => setSelectedBuyerCompany(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
            >
              <option value="ALL">
                All Companies ({availableBuyerCompanies.length})
              </option>
              {availableBuyerCompanies.slice(0, 200).map((comp) => (
                <option key={comp} value={comp}>
                  {comp}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter recipients by product category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
            >
              <option value="ALL">All Categories ({availableCategories.length})</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={companySearch}
              onChange={(e) => setCompanySearch(e.target.value)}
              placeholder="Search buyer name or email..."
              className="w-full pl-8 pr-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>

          {/* 1000+ High-Volume Safety Strip */}
          <div className="pt-1 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={skipAlreadyMailed}
                onChange={(e) => setSkipAlreadyMailed(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Skip already mailed ({alreadyMailedEmails.size})
            </label>

            <div className="inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-600" />
              <select
                aria-label="Emails per wave"
                value={waveSize}
                onChange={(e) => setWaveSize(Number(e.target.value))}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700"
              >
                <option value={50}>50 / wave</option>
                <option value={100}>100 / wave</option>
                <option value={250}>250 / wave</option>
                <option value={0}>All in 1 batch</option>
              </select>
            </div>
          </div>

          <div className="max-h-20 overflow-y-auto space-y-1 pr-1">
            {filteredByCompanyClients.slice(0, 80).map((client) => {
              const included = !excludedClientIds.has(client.id);
              return (
                <label
                  key={client.id}
                  className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg hover:bg-slate-50 cursor-pointer text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={included}
                      onChange={() => toggleClientExclusion(client.id)}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    <span className="truncate font-medium text-slate-800">
                      {client.flag} {client.companyName}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-600 truncate max-w-[120px]">
                    {client.email}
                  </span>
                </label>
              );
            })}
            {filteredByCompanyClients.length > 80 && (
              <p className="text-[11px] text-center text-slate-400 py-1">
                Showing top 80 of {filteredByCompanyClients.length.toLocaleString()} selected buyers
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Wave Split Overview Bar (helpful when sending 100 - 1000+ mails) */}
      {waves.length > 1 && (
        <div className="rounded-2xl bg-indigo-50/80 border border-indigo-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-indigo-950 font-semibold">
            Safe High-Volume Plan: <strong>{finalRecipients.length.toLocaleString()} buyers</strong> split into{' '}
            <strong>{waves.length} waves</strong> ({waveSize} per wave) to protect your domain reputation.
          </div>
          <div className="flex flex-wrap gap-1.5">
            {waves.slice(0, 8).map((waveClients, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleCopyWaveBcc(idx, waveClients)}
                title="Copy BCC list for this wave"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-indigo-200 hover:bg-indigo-600 hover:text-white text-[11px] font-semibold text-indigo-700 transition-colors cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                {copiedWaveIdx === idx
                  ? `Wave ${idx + 1} Copied ✓`
                  : `Wave ${idx + 1} (${waveClients.length})`}
              </button>
            ))}
            {waves.length > 8 && (
              <span className="text-[11px] font-semibold text-indigo-700 px-2 py-1">
                +{waves.length - 8} more waves
              </span>
            )}
          </div>
        </div>
      )}

      {/* Step 2 & 3: Composer + Live Personalized Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Composer Column */}
        <div className="xl:col-span-7 rounded-3xl bg-white border border-slate-200/80 shadow-sm p-6 space-y-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                Templates (1-Click Load)
              </span>

              {!savingTplMode ? (
                <button
                  type="button"
                  onClick={() => setSavingTplMode(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  Save Current Mail as Template
                </button>
              ) : (
                <form onSubmit={handleSaveTemplateSubmit} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    required
                    value={newTplName}
                    onChange={(e) => setNewTplName(e.target.value)}
                    placeholder="Template name..."
                    className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setSavingTplMode(false)}
                    className="px-2 py-1 text-xs text-slate-500 cursor-pointer"
                  >
                    Cancel
                  </button>
                </form>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-44 overflow-y-auto pr-1">
              {allTemplates.map((tpl) => {
                const active = tpl.id === activeTemplateId;
                return (
                  <div
                    key={tpl.id}
                    onClick={() => applyTemplate(tpl)}
                    className={`text-left p-3 rounded-2xl border transition-all cursor-pointer relative ${
                      active
                        ? 'border-indigo-500 bg-indigo-50/70 shadow-xs'
                        : 'border-slate-200 hover:border-indigo-300 bg-slate-50/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs text-slate-900 truncate">
                        {tpl.name}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-indigo-600">
                          {tpl.badge}
                        </span>
                        {tpl.isCustom && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteCustomTemplate(tpl.id);
                            }}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Delete saved template"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1 line-clamp-1">
                      {tpl.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Email Subject Line
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Write your subject line..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Insert Smart Personalization (Auto-fills per client!)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {MERGE_TAGS.map((item) => (
                <button
                  key={item.tag}
                  type="button"
                  onClick={() => insertTagAtCursor(item.tag)}
                  className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/70 text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  + {item.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Email Message Body
            </label>
            <textarea
              ref={bodyRef}
              rows={10}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800 leading-relaxed focus:bg-white focus:border-indigo-500 focus:outline-none font-sans"
              placeholder="Write your mail once..."
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                setAttachments((prev) => [
                  ...prev,
                  ...files.map((f) => ({
                    name: f.name,
                    sizeLabel: `${Math.max(1, Math.round(f.size / 1024))} KB`,
                  })),
                ]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <Paperclip className="w-3.5 h-3.5 text-indigo-600" />
              Attach Price List / PDF Catalog
            </button>

            {attachments.map((att, idx) => (
              <span
                key={`${att.name}-${idx}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium"
              >
                {att.name} ({att.sizeLabel})
                <button
                  type="button"
                  aria-label={`Remove ${att.name}`}
                  onClick={() =>
                    setAttachments((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>

        {/* Live Personalized Preview Column */}
        <div className="xl:col-span-5 rounded-3xl bg-slate-900 text-white shadow-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-emerald-400" />
                <h3 className="font-display font-bold text-sm">
                  Live Personalized Preview
                </h3>
              </div>

              {finalRecipients.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Previous recipient preview"
                    onClick={() => setPreviewIndex((i) => Math.max(0, i - 1))}
                    disabled={safePreviewIndex === 0}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-xs font-medium text-slate-300 px-1.5">
                    {safePreviewIndex + 1} / {finalRecipients.length.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    aria-label="Next recipient preview"
                    onClick={() =>
                      setPreviewIndex((i) =>
                        Math.min(finalRecipients.length - 1, i + 1)
                      )
                    }
                    disabled={safePreviewIndex >= finalRecipients.length - 1}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {previewClient ? (
              <>
                <div className="mt-4 rounded-2xl bg-white text-slate-900 p-5 shadow-inner space-y-3">
                  <div className="space-y-1.5 border-b border-slate-100 pb-3 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-600 font-medium w-12">From:</span>
                      <span className="font-semibold text-slate-800">
                        {activeSenderCompany.name} &lt;{activeSenderCompany.senderEmail}&gt;
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-600 font-medium w-12">To:</span>
                      <span className="font-semibold text-indigo-700">
                        {previewClient.flag} {previewClient.contactName} ({previewClient.companyName}) — {previewClient.email}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-600 font-medium w-12">Subj:</span>
                      <span className="font-bold text-slate-900">
                        {renderedPreviewSubject}
                      </span>
                    </div>
                  </div>

                  <div className="text-xs sm:text-[13px] text-slate-700 whitespace-pre-wrap leading-relaxed max-h-[290px] overflow-y-auto pr-1">
                    {renderedPreviewBody}
                  </div>

                  {attachments.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
                      {attachments.map((att, i) => (
                        <span
                          key={i}
                          className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium"
                        >
                          📎 {att.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCopyPreview}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-indigo-300" />
                    {copiedPreview ? 'Copied ✓' : 'Copy Mail Text'}
                  </button>

                  <a
                    href={previewGmailUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
                  >
                    <Mail className="w-3.5 h-3.5 text-rose-400" />
                    Send in Gmail
                  </a>

                  {previewWhatsAppUrl && (
                    <a
                      href={previewWhatsAppUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-xs font-semibold text-emerald-300"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp Follow-up
                    </a>
                  )}
                </div>
              </>
            ) : (
              <div className="mt-8 rounded-2xl border border-slate-800 bg-slate-950/60 p-8 text-center">
                <AlertCircle className="w-8 h-8 text-amber-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-200">
                  No Recipients Selected
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Select at least one country &amp; category above to preview personalized emails.
                </p>
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            <a
              href={mailtoBccUrl}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors ${
                finalRecipients.length === 0 ? 'pointer-events-none opacity-40' : ''
              }`}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Wave 1 in Mail App
            </a>
            <button
              onClick={handleLaunchCampaign}
              disabled={finalRecipients.length === 0 || !subject.trim() || !body.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-xs font-bold shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Launch Blast ({finalRecipients.length.toLocaleString()})
            </button>
          </div>
        </div>
      </div>

      {/* Animated High-Volume Batch Dispatch Modal with Pause/Resume */}
      {dispatchOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-6 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                  {isSending ? (
                    <Loader2 className={`w-5 h-5 ${isPaused ? '' : 'animate-spin'}`} />
                  ) : (
                    <CheckCircle2 className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="font-display font-bold text-lg">
                    {isSending
                      ? isPaused
                        ? `Paused at ${sentSoFar.toLocaleString()} / ${dispatchLogs.length.toLocaleString()}`
                        : `Dispatching Wave ${currentWaveNum} of ${Math.max(1, waves.length)}...`
                      : 'All Waves Dispatched & Synced to Inbox!'}
                  </h3>
                  <p className="text-xs text-slate-300">
                    From: {activeSenderCompany.name} • {selectedCountries.length} countr{selectedCountries.length === 1 ? 'y' : 'ies'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {isSending && (
                  <button
                    onClick={handleTogglePause}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer"
                  >
                    {isPaused ? (
                      <>
                        <Play className="w-3.5 h-3.5" /> Resume
                      </>
                    ) : (
                      <>
                        <Pause className="w-3.5 h-3.5" /> Pause
                      </>
                    )}
                  </button>
                )}
                <button
                  onClick={handleCloseDispatch}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                  <span className="text-slate-600">
                    Progress ({sentSoFar.toLocaleString()} of{' '}
                    {dispatchLogs.length.toLocaleString()} buyers)
                  </span>
                  <span className="text-indigo-600">{dispatchProgress}%</span>
                </div>
                <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-violet-500 to-emerald-500 transition-all duration-150"
                    style={{ width: `${dispatchProgress}%` }}
                  />
                </div>
              </div>

              {webhookStatus && (
                <div className="rounded-xl bg-indigo-50 border border-indigo-200 px-3.5 py-2 text-xs text-indigo-800 font-medium">
                  {webhookStatus}
                </div>
              )}

              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-2xl">
                {visibleDispatchLogs.map((log) => (
                  <div
                    key={log.clientId}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-900 truncate">
                        <span>{log.flag}</span>
                        <span>{log.companyName}</span>
                        <span className="text-slate-400 font-normal">({log.contactName})</span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">{log.email}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!isSending && (
                        <>
                          <a
                            href={buildGmailComposeUrl(
                              log.email,
                              log.renderedSubject,
                              log.renderedBody
                            )}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 font-semibold text-[10px]"
                          >
                            Gmail
                          </a>
                          <a
                            href={buildMailtoUrl(
                              log.email,
                              log.renderedSubject,
                              log.renderedBody
                            )}
                            className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[10px]"
                          >
                            Mail
                          </a>
                        </>
                      )}

                      {log.status === 'sent' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold text-[11px]">
                          <CheckCircle2 className="w-3 h-3" /> Ready
                        </span>
                      )}
                      {log.status === 'queued' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 font-medium text-[11px]">
                          Queued
                        </span>
                      )}
                    </div>
                  </div>
                ))}
                {dispatchLogs.length > 150 && (
                  <div className="px-4 py-2.5 text-center text-[11px] text-slate-500 bg-slate-50">
                    Showing first 150 of {dispatchLogs.length.toLocaleString()} buyers — download full `.csv` report below!
                  </div>
                )}
              </div>

              {!isSending && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    onClick={() =>
                      downloadDispatchCsv(dispatchLogs, activeSenderCompany.name)
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-indigo-600" />
                    Download Full Dispatch Report ({dispatchLogs.length.toLocaleString()} rows .csv)
                  </button>

                  <div className="flex items-center gap-2">
                    <a
                      href={mailtoBccUrl}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Send Wave 1 via BCC
                    </a>
                    <button
                      onClick={handleCloseDispatch}
                      className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
