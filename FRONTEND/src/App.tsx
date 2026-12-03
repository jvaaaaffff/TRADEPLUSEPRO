import { Suspense, lazy, startTransition, useEffect, useMemo, useState } from 'react';
import type {
  ActiveTab,
  CampaignRecord,
  ClientRecord,
  ColumnMapping,
  EmailTemplate,
  GmailConnectionState,
  MailThread,
  ParsedSheetRaw,
  SenderCompanyProfile,
  UploadDedupStats,
} from './types/trade';
import {
  segmentClientsByCategory,
  segmentClientsByCountry,
} from './utils/countryUtils';
import { dbGet, dbSet } from './utils/dbStorage';
import { computeResponseAnalytics } from './utils/gmailUtils';
import { DEFAULT_SENDER_COMPANIES } from './utils/mailUtils';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';

const ExcelHubView = lazy(() =>
  import('./components/ExcelHubView').then((m) => ({ default: m.ExcelHubView }))
);
const BuyersDirectoryView = lazy(() =>
  import('./components/BuyersDirectoryView').then((m) => ({
    default: m.BuyersDirectoryView,
  }))
);
const MailComposerView = lazy(() =>
  import('./components/MailComposerView').then((m) => ({
    default: m.MailComposerView,
  }))
);
const InboxView = lazy(() =>
  import('./components/InboxView').then((m) => ({ default: m.InboxView }))
);
const CompanySettingsView = lazy(() =>
  import('./components/CompanySettingsView').then((m) => ({
    default: m.CompanySettingsView,
  }))
);

const STORAGE_COMPANIES_KEY = 'tradepulse_sender_companies_v1';
const STORAGE_CAMPAIGNS_KEY = 'tradepulse_campaigns_v1';
const STORAGE_WEBHOOK_KEY = 'tradepulse_webhook_url_v1';
const STORAGE_CLIENTS_KEY = 'tradepulse_clients_v1';
const STORAGE_FILENAME_KEY = 'tradepulse_filename_v1';
const STORAGE_CUSTOM_TPL_KEY = 'tradepulse_custom_templates_v1';
const STORAGE_THREADS_KEY = 'tradepulse_mail_threads_v1';
const STORAGE_GMAIL_CONN_KEY = 'tradepulse_gmail_conn_v1';
const STORAGE_BACKEND_URL_KEY = 'tradepulse_backend_url_v1';
const STORAGE_MONGO_SYNC_KEY = 'tradepulse_mongo_sync_v1';

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [rawSheet, setRawSheet] = useState<ParsedSheetRaw | null>(null);
  const [activeMapping, setActiveMapping] = useState<ColumnMapping | null>(null);
  const [uploadStats, setUploadStats] = useState<UploadDedupStats | null>(null);
  const [dbHydrated, setDbHydrated] = useState(false);

  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [mailThreads, setMailThreads] = useState<MailThread[]>([]);

  const [fileName, setFileName] = useState<string>(() => {
    return localStorage.getItem(STORAGE_FILENAME_KEY) ?? '';
  });

  // Cross-page navigation filters
  const [buyersCountryFilter, setBuyersCountryFilter] = useState<string>('ALL');
  const [buyersCategoryFilter, setBuyersCategoryFilter] = useState<string>('ALL');
  const [composerInitialCountries, setComposerInitialCountries] = useState<string[]>([]);
  const [composerInitialCategory, setComposerInitialCategory] = useState<string | undefined>(undefined);
  const [clonedSubject, setClonedSubject] = useState<string | undefined>(undefined);
  const [clonedBody, setClonedBody] = useState<string | undefined>(undefined);

  const [customTemplates, setCustomTemplates] = useState<EmailTemplate[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CUSTOM_TPL_KEY);
      if (saved) return JSON.parse(saved) as EmailTemplate[];
    } catch {
      // ignore
    }
    return [];
  });

  const [senderCompanies, setSenderCompanies] = useState<SenderCompanyProfile[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_COMPANIES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as SenderCompanyProfile[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
    return DEFAULT_SENDER_COMPANIES;
  });

  const [activeCompanyId, setActiveCompanyId] = useState<string>(
    () => senderCompanies[0]?.id ?? DEFAULT_SENDER_COMPANIES[0].id
  );

  const [gmailConnection, setGmailConnection] = useState<GmailConnectionState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_GMAIL_CONN_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as GmailConnectionState;
        return {
          ...parsed,
          connected: parsed.mode === 'demo',
          accessToken: undefined,
        };
      }
    } catch {
      // ignore
    }
    return {
      connected: false,
      mode: 'disconnected',
      emailAddress: '',
      googleClientId: '',
    };
  });

  const [webhookUrl, setWebhookUrl] = useState<string>(() => {
    return localStorage.getItem(STORAGE_WEBHOOK_KEY) ?? '';
  });

  const [backendUrl, setBackendUrl] = useState<string>(() => {
    return localStorage.getItem(STORAGE_BACKEND_URL_KEY) ?? 'http://localhost:5000';
  });

  const [mongoSyncEnabled, setMongoSyncEnabled] = useState<boolean>(() => {
    return localStorage.getItem(STORAGE_MONGO_SYNC_KEY) === '1';
  });

  const [mongoStatusText, setMongoStatusText] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const [dbClients, dbCampaigns, dbThreads] = await Promise.all([
        dbGet<ClientRecord[]>(STORAGE_CLIENTS_KEY),
        dbGet<CampaignRecord[]>(STORAGE_CAMPAIGNS_KEY),
        dbGet<MailThread[]>(STORAGE_THREADS_KEY),
      ]);
      if (!active) return;

      if (Array.isArray(dbClients)) {
        setClients(dbClients);
      } else {
        try {
          const legacy = localStorage.getItem(STORAGE_CLIENTS_KEY);
          if (legacy) setClients(JSON.parse(legacy) as ClientRecord[]);
        } catch {
          // ignore
        }
      }

      if (Array.isArray(dbCampaigns)) setCampaigns(dbCampaigns);
      if (Array.isArray(dbThreads)) setMailThreads(dbThreads);
      setDbHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!dbHydrated) return;
    void dbSet(STORAGE_CLIENTS_KEY, clients);
    try {
      localStorage.setItem(STORAGE_FILENAME_KEY, fileName);
    } catch {
      // ignore
    }
  }, [clients, fileName, dbHydrated]);

  useEffect(() => {
    if (!dbHydrated) return;
    void dbSet(STORAGE_CAMPAIGNS_KEY, campaigns.slice(0, 50));
  }, [campaigns, dbHydrated]);

  useEffect(() => {
    if (!dbHydrated) return;
    void dbSet(STORAGE_THREADS_KEY, mailThreads.slice(0, 2000));
  }, [mailThreads, dbHydrated]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CUSTOM_TPL_KEY, JSON.stringify(customTemplates));
    } catch {
      // ignore
    }
  }, [customTemplates]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_COMPANIES_KEY, JSON.stringify(senderCompanies));
    } catch {
      // ignore
    }
  }, [senderCompanies]);

  useEffect(() => {
    try {
      const { accessToken: _omit, ...persistable } = gmailConnection;
      localStorage.setItem(STORAGE_GMAIL_CONN_KEY, JSON.stringify(persistable));
    } catch {
      // ignore
    }
  }, [gmailConnection]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WEBHOOK_KEY, webhookUrl);
      localStorage.setItem(STORAGE_BACKEND_URL_KEY, backendUrl);
      localStorage.setItem(STORAGE_MONGO_SYNC_KEY, mongoSyncEnabled ? '1' : '0');
    } catch {
      // ignore
    }
  }, [webhookUrl, backendUrl, mongoSyncEnabled]);

  const handleConnectMongoBackend = async () => {
    const api = await import('./utils/apiClient');
    try {
      const health = await api.checkBackendHealth(backendUrl);
      if (!health.mongodb.connected) {
        setMongoSyncEnabled(false);
        setMongoStatusText(
          `Backend reached, but MongoDB is ${health.mongodb.state}. Start MongoDB (localhost:27017) or set Atlas URI in BACKEND/.env.`
        );
        return;
      }
      setMongoSyncEnabled(true);
      if (clients.length > 0) {
        const synced = await api.apiBulkUploadClients(
          backendUrl,
          clients,
          'merge',
          fileName || 'Local_Sync.xlsx'
        );
        setClients(synced.items);
      } else {
        const remoteClients = await api.apiFetchClients(backendUrl);
        if (remoteClients.length > 0) setClients(remoteClients);
      }
      setMongoStatusText(
        `Connected to MongoDB (${health.mongodb.host}/${health.mongodb.database})!`
      );
    } catch (err) {
      setMongoSyncEnabled(false);
      setMongoStatusText(
        err instanceof Error
          ? `Could not reach backend at ${backendUrl}: ${err.message}`
          : 'Backend unreachable.'
      );
    }
  };

  const countrySegments = useMemo(
    () => segmentClientsByCountry(clients),
    [clients]
  );

  const categorySegments = useMemo(
    () => segmentClientsByCategory(clients),
    [clients]
  );

  const activeCompany = useMemo(
    () =>
      senderCompanies.find((c) => c.id === activeCompanyId) ??
      senderCompanies[0] ??
      DEFAULT_SENDER_COMPANIES[0],
    [senderCompanies, activeCompanyId]
  );

  const responseAnalytics = useMemo(
    () => computeResponseAnalytics(mailThreads),
    [mailThreads]
  );

  const unreadInboxCount = useMemo(
    () => mailThreads.reduce((sum, t) => sum + t.unreadCount, 0),
    [mailThreads]
  );

  const alreadyMailedEmails = useMemo(
    () => new Set(mailThreads.map((t) => t.buyerEmail.toLowerCase())),
    [mailThreads]
  );

  const handleSheetParsed = async (
    parsed: ParsedSheetRaw,
    fileObj?: File,
    mode: 'replace' | 'merge' = 'replace'
  ) => {
    const { buildClientsWithDedup, deduplicateClients } = await import('./utils/excelParser');
    if (fileObj) setUploadedFile(fileObj);
    setRawSheet(parsed);
    setActiveMapping(parsed.detectedMapping);

    const { clients: incomingClean, stats } = buildClientsWithDedup(
      parsed.rows,
      parsed.detectedMapping
    );

    if (mode === 'merge' && clients.length > 0) {
      const mergedResult = deduplicateClients([...clients, ...incomingClean]);
      setClients(mergedResult.clients);
      setUploadStats({
        rawRows: stats.rawRows,
        uniqueClients: mergedResult.clients.length,
        mergedDuplicates:
          stats.mergedDuplicates +
          (clients.length + incomingClean.length - mergedResult.clients.length),
        invalidEmails: mergedResult.stats.invalidEmails,
      });
      setFileName(
        fileName ? `${fileName} + ${parsed.fileName}` : parsed.fileName
      );
    } else {
      setClients(incomingClean);
      setUploadStats(stats);
      setFileName(parsed.fileName);
    }

    if (mongoSyncEnabled) {
      try {
        const api = await import('./utils/apiClient');
        const res = await api.apiBulkUploadClients(
          backendUrl,
          incomingClean,
          mode,
          parsed.fileName
        );
        setClients(res.items);
      } catch {
        // local IndexedDB remains authoritative if backend temporarily offline
      }
    }
  };

  const handleMappingChange = async (nextMapping: ColumnMapping) => {
    setActiveMapping(nextMapping);
    if (rawSheet) {
      const { buildClientsWithDedup } = await import('./utils/excelParser');
      const { clients: rebuilt, stats } = buildClientsWithDedup(
        rawSheet.rows,
        nextMapping
      );
      setClients(rebuilt);
      setUploadStats(stats);
    }
  };

  const handleSwitchWorksheet = async (sheetName: string) => {
    if (!uploadedFile) return;
    const { parseExcelFile } = await import('./utils/excelParser');
    const parsed = await parseExcelFile(uploadedFile, sheetName);
    await handleSheetParsed(parsed, uploadedFile, 'replace');
  };

  const handleLoadSampleData = async () => {
    const { getSampleDataset } = await import('./utils/excelParser');
    const sample = getSampleDataset();
    startTransition(() => {
      setUploadedFile(null);
      setFileName(sample.fileName);
      setRawSheet({
        fileName: sample.fileName,
        sheetNames: ['International Clients'],
        activeSheet: 'International Clients',
        headers: sample.headers,
        rows: sample.rows,
        detectedMapping: sample.mapping,
      });
      setActiveMapping(sample.mapping);
      setClients(sample.clients);
      setUploadStats(sample.stats);
      setActiveTab('excel-hub');
    });
  };

  const handleLoadBulk1200Data = async () => {
    const { generateBulk1200DemoDataset } = await import('./utils/excelParser');
    const bulk = generateBulk1200DemoDataset();
    setUploadedFile(null);
    setRawSheet(null);
    setActiveMapping(null);
    setFileName(bulk.fileName);
    setClients(bulk.clients);
    setUploadStats(bulk.stats);
    setActiveTab('excel-hub');
  };

  const handleViewBuyersForCountry = (country: string) => {
    setBuyersCountryFilter(country);
    setBuyersCategoryFilter('ALL');
    setActiveTab('buyers');
  };

  const handleViewBuyersForCategory = (category: string) => {
    setBuyersCountryFilter('ALL');
    setBuyersCategoryFilter(category);
    setActiveTab('buyers');
  };

  const handleViewAllBuyers = () => {
    setBuyersCountryFilter('ALL');
    setBuyersCategoryFilter('ALL');
    setActiveTab('buyers');
  };

  const handleComposeForCountry = (country: string) => {
    setClonedSubject(undefined);
    setClonedBody(undefined);
    setComposerInitialCategory(undefined);
    setComposerInitialCountries([country]);
    setActiveTab('composer');
  };

  const handleComposeForCategory = (category: string) => {
    setClonedSubject(undefined);
    setClonedBody(undefined);
    setComposerInitialCountries(countrySegments.map((s) => s.country));
    setComposerInitialCategory(category);
    setActiveTab('composer');
  };

  const handleComposeForFiltered = (country: string, category: string) => {
    setClonedSubject(undefined);
    setClonedBody(undefined);
    setComposerInitialCountries(
      country === 'ALL' ? countrySegments.map((s) => s.country) : [country]
    );
    setComposerInitialCategory(category === 'ALL' ? undefined : category);
    setActiveTab('composer');
  };

  const handleComposeAll = () => {
    setClonedSubject(undefined);
    setClonedBody(undefined);
    setComposerInitialCategory(undefined);
    setComposerInitialCountries(countrySegments.map((s) => s.country));
    setActiveTab('composer');
  };

  const handleCloneCampaign = (campaign: CampaignRecord) => {
    setActiveCompanyId(campaign.senderCompanyId);
    setComposerInitialCategory(undefined);
    setComposerInitialCountries(campaign.targetCountries);
    setClonedSubject(campaign.subjectTemplate);
    setClonedBody(campaign.logs[0]?.renderedBody ?? undefined);
    setActiveTab('composer');
  };

  const handleCampaignCompleted = async (campaign: CampaignRecord) => {
    setCampaigns((prev) => [campaign, ...prev]);
    const { createThreadsFromCampaign } = await import('./utils/gmailUtils');
    const newThreads = createThreadsFromCampaign(campaign, activeCompany, clients);
    setMailThreads((prev) => [...newThreads, ...prev]);
  };

  const handleSimulateReplies = async () => {
    const { generateSimulatedReplies } = await import('./utils/gmailUtils');
    setMailThreads((prev) => generateSimulatedReplies(prev, clients, activeCompany));
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 overflow-x-hidden">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        totalClients={clients.length}
        totalCountries={countrySegments.length}
        activeCompany={activeCompany}
        campaignCount={campaigns.length}
        repliedCount={responseAnalytics.totalReplied}
        unreadInboxCount={unreadInboxCount}
        gmailConnected={gmailConnection.connected}
      />

      <main className="flex-1 min-w-0 p-3.5 sm:p-6 lg:p-8 pb-24 lg:pb-8 max-w-[1440px] mx-auto w-full">
        <Suspense
          fallback={
            <div className="rounded-3xl bg-white border border-slate-200 p-10 text-center text-sm font-medium text-slate-600 min-h-[600px]">
              Loading workspace...
            </div>
          }
        >
        {activeTab === 'dashboard' && (
          <DashboardView
            clients={clients}
            countrySegments={countrySegments}
            campaigns={campaigns}
            fileName={fileName}
            isHydrated={dbHydrated}
            responseStats={{
              sent: responseAnalytics.totalSent,
              replied: responseAnalytics.totalReplied,
              ratePct: responseAnalytics.responseRatePct,
            }}
            onNavigate={setActiveTab}
            onLoadSampleData={handleLoadSampleData}
            onComposeForCountry={handleComposeForCountry}
            onCloneCampaign={handleCloneCampaign}
          />
        )}

        {activeTab === 'excel-hub' && (
          <ExcelHubView
            clients={clients}
            countrySegments={countrySegments}
            categorySegments={categorySegments}
            rawSheet={rawSheet}
            activeMapping={activeMapping}
            fileName={fileName}
            uploadStats={uploadStats}
            onSheetParsed={handleSheetParsed}
            onMappingChange={handleMappingChange}
            onSwitchWorksheet={handleSwitchWorksheet}
            onLoadSampleData={handleLoadSampleData}
            onLoadBulk1200Data={handleLoadBulk1200Data}
            onViewBuyersForCountry={handleViewBuyersForCountry}
            onViewBuyersForCategory={handleViewBuyersForCategory}
            onViewAllBuyers={handleViewAllBuyers}
            onComposeForCountry={handleComposeForCountry}
            onComposeForCategory={handleComposeForCategory}
            onComposeAll={handleComposeAll}
          />
        )}

        {activeTab === 'buyers' && (
          <BuyersDirectoryView
            clients={clients}
            countrySegments={countrySegments}
            categorySegments={categorySegments}
            initialCountryFilter={buyersCountryFilter}
            initialCategoryFilter={buyersCategoryFilter}
            onAddClient={async (newClient) => {
              const { deduplicateClients } = await import('./utils/excelParser');
              const merged = deduplicateClients([newClient, ...clients]);
              setClients(merged.clients);
              if (!fileName) setFileName('Manual Buyer Database');
              if (mongoSyncEnabled) {
                try {
                  const api = await import('./utils/apiClient');
                  await api.apiAddClient(backendUrl, newClient);
                } catch {
                  // ignore offline error
                }
              }
            }}
            onUpdateClient={async (updated) => {
              setClients((prev) =>
                prev.map((c) => (c.id === updated.id ? updated : c))
              );
              if (mongoSyncEnabled && /^[a-f0-9]{24}$/i.test(updated.id)) {
                try {
                  const api = await import('./utils/apiClient');
                  await api.apiUpdateClient(backendUrl, updated);
                } catch {
                  // ignore
                }
              }
            }}
            onRemoveClient={async (id) => {
              setClients((prev) => prev.filter((c) => c.id !== id));
              if (mongoSyncEnabled && /^[a-f0-9]{24}$/i.test(id)) {
                try {
                  const api = await import('./utils/apiClient');
                  await api.apiDeleteClient(backendUrl, id);
                } catch {
                  // ignore
                }
              }
            }}
            onBulkRemoveClients={async (ids) => {
              const idSet = new Set(ids);
              setClients((prev) => prev.filter((c) => !idSet.has(c.id)));
              const mongoIds = ids.filter((id) => /^[a-f0-9]{24}$/i.test(id));
              if (mongoSyncEnabled && mongoIds.length > 0) {
                try {
                  const api = await import('./utils/apiClient');
                  await api.apiBulkDeleteClients(backendUrl, mongoIds);
                } catch {
                  // ignore
                }
              }
            }}
            onClearAllClients={async () => {
              setClients([]);
              setRawSheet(null);
              setActiveMapping(null);
              setUploadStats(null);
              setFileName('');
              setUploadedFile(null);
              if (mongoSyncEnabled) {
                try {
                  const api = await import('./utils/apiClient');
                  await api.apiClearClients(backendUrl);
                } catch {
                  // ignore
                }
              }
            }}
            onGoToUpload={() => setActiveTab('excel-hub')}
            onComposeForFiltered={handleComposeForFiltered}
          />
        )}

        {activeTab === 'composer' && (
          <MailComposerView
            clients={clients}
            countrySegments={countrySegments}
            senderCompanies={senderCompanies}
            activeCompanyId={activeCompany.id}
            onSelectCompanyId={setActiveCompanyId}
            initialCountries={composerInitialCountries}
            initialCategory={composerInitialCategory}
            initialTemplateSubject={clonedSubject}
            initialTemplateBody={clonedBody}
            alreadyMailedEmails={alreadyMailedEmails}
            customTemplates={customTemplates}
            onSaveCustomTemplate={(tpl) =>
              setCustomTemplates((prev) => [tpl, ...prev])
            }
            onDeleteCustomTemplate={(id) =>
              setCustomTemplates((prev) => prev.filter((t) => t.id !== id))
            }
            webhookUrl={webhookUrl}
            onCampaignCompleted={handleCampaignCompleted}
            onGoToExcelHub={() => setActiveTab('excel-hub')}
          />
        )}

        {activeTab === 'inbox' && (
          <InboxView
            threads={mailThreads}
            clients={clients}
            activeCompany={activeCompany}
            connection={gmailConnection}
            onUpdateConnection={setGmailConnection}
            onUpdateThreads={setMailThreads}
            onSimulateReplies={handleSimulateReplies}
            onGoToComposer={() => setActiveTab('composer')}
          />
        )}

        {activeTab === 'companies' && (
          <CompanySettingsView
            companies={senderCompanies}
            activeCompanyId={activeCompany.id}
            webhookUrl={webhookUrl}
            backendUrl={backendUrl}
            mongoSyncEnabled={mongoSyncEnabled}
            mongoStatusText={mongoStatusText}
            onSelectActiveCompany={setActiveCompanyId}
            onAddCompany={(comp) => setSenderCompanies((prev) => [...prev, comp])}
            onUpdateCompany={(updated) =>
              setSenderCompanies((prev) =>
                prev.map((c) => (c.id === updated.id ? updated : c))
              )
            }
            onDeleteCompany={(id) => {
              setSenderCompanies((prev) => {
                const filtered = prev.filter((c) => c.id !== id);
                if (activeCompanyId === id && filtered[0]) {
                  setActiveCompanyId(filtered[0].id);
                }
                return filtered;
              });
            }}
            onWebhookUrlChange={setWebhookUrl}
            onBackendUrlChange={setBackendUrl}
            onConnectMongoBackend={handleConnectMongoBackend}
            onDisconnectMongoBackend={() => {
              setMongoSyncEnabled(false);
              setMongoStatusText('Disconnected from MongoDB backend.');
            }}
          />
        )}
        </Suspense>
      </main>
    </div>
  );
}

export default App;
