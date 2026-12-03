import type {
  CampaignRecord,
  ClientRecord,
  EmailTemplate,
  MailThread,
  SenderCompanyProfile,
  UploadDedupStats,
} from '../types/trade';

export interface BackendHealthResponse {
  ok: boolean;
  service: string;
  mongodb: {
    connected: boolean;
    state: string;
    host: string | null;
    database: string | null;
    lastError: string | null;
  };
  smtpConfigured: boolean;
}

async function apiRequest<T>(
  baseUrl: string,
  path: string,
  options?: RequestInit
): Promise<T> {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const res = await fetch(`${cleanBase}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
    ...options,
  });
  const json = (await res.json()) as T & { ok?: boolean; error?: string };
  if (!res.ok) {
    throw new Error(json.error || `API request failed (${res.status})`);
  }
  return json;
}

export async function checkBackendHealth(baseUrl: string): Promise<BackendHealthResponse> {
  return apiRequest<BackendHealthResponse>(baseUrl, '/api/health');
}

export async function apiFetchClients(baseUrl: string): Promise<ClientRecord[]> {
  const data = await apiRequest<{ items: ClientRecord[] }>(
    baseUrl,
    '/api/clients?limit=5000'
  );
  return data.items;
}

export async function apiBulkUploadClients(
  baseUrl: string,
  clients: ClientRecord[],
  mode: 'merge' | 'replace',
  sourceFile: string
): Promise<{ items: ClientRecord[]; stats: UploadDedupStats }> {
  const data = await apiRequest<{ items: ClientRecord[]; stats: UploadDedupStats }>(
    baseUrl,
    '/api/clients/bulk-upload',
    {
      method: 'POST',
      body: JSON.stringify({ mode, sourceFile, clients }),
    }
  );
  return data;
}

export async function apiAddClient(
  baseUrl: string,
  client: ClientRecord
): Promise<ClientRecord> {
  const data = await apiRequest<{ item: ClientRecord }>(baseUrl, '/api/clients', {
    method: 'POST',
    body: JSON.stringify(client),
  });
  return data.item;
}

export async function apiUpdateClient(
  baseUrl: string,
  client: ClientRecord
): Promise<ClientRecord> {
  const data = await apiRequest<{ item: ClientRecord }>(
    baseUrl,
    `/api/clients/${client.id}`,
    {
      method: 'PATCH',
      body: JSON.stringify(client),
    }
  );
  return data.item;
}

export async function apiDeleteClient(baseUrl: string, id: string): Promise<void> {
  await apiRequest(baseUrl, `/api/clients/${id}`, { method: 'DELETE' });
}

export async function apiBulkDeleteClients(
  baseUrl: string,
  ids: string[]
): Promise<void> {
  await apiRequest(baseUrl, '/api/clients/bulk-delete', {
    method: 'POST',
    body: JSON.stringify({ ids }),
  });
}

export async function apiClearClients(baseUrl: string): Promise<void> {
  await apiRequest(baseUrl, '/api/clients', { method: 'DELETE' });
}

export async function apiFetchCompanies(
  baseUrl: string
): Promise<SenderCompanyProfile[]> {
  const data = await apiRequest<{ items: SenderCompanyProfile[] }>(
    baseUrl,
    '/api/companies'
  );
  return data.items;
}

export async function apiFetchTemplates(baseUrl: string): Promise<EmailTemplate[]> {
  const data = await apiRequest<{ items: EmailTemplate[] }>(
    baseUrl,
    '/api/templates'
  );
  return data.items;
}

export async function apiFetchCampaigns(baseUrl: string): Promise<CampaignRecord[]> {
  const data = await apiRequest<{ items: CampaignRecord[] }>(
    baseUrl,
    '/api/campaigns'
  );
  return data.items;
}

export async function apiFetchInbox(baseUrl: string): Promise<MailThread[]> {
  const data = await apiRequest<{ items: MailThread[] }>(baseUrl, '/api/inbox');
  return data.items;
}
