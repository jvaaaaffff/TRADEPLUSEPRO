import type {
  CampaignRecord,
  ClientRecord,
  MailThread,
  SenderCompanyProfile,
} from '../types/trade';

export interface CountryResponseStat {
  country: string;
  flag: string;
  sent: number;
  replied: number;
  hotLeads: number;
  ratePct: number;
}

export interface ResponseAnalyticsSummary {
  totalSent: number;
  totalReplied: number;
  hotLeads: number;
  awaitingReply: number;
  responseRatePct: number;
  byCountry: CountryResponseStat[];
}

export function createThreadsFromCampaign(
  campaign: CampaignRecord,
  senderCompany: SenderCompanyProfile,
  clients: ClientRecord[]
): MailThread[] {
  const clientById = new Map(clients.map((c) => [c.id, c]));
  const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return campaign.logs.map((log) => {
    const matched = clientById.get(log.clientId);
    return {
      id: `thread-${campaign.id}-${log.clientId}`,
      clientId: log.clientId,
      buyerEmail: log.email,
      buyerName: log.contactName,
      companyName: log.companyName,
      country: log.country,
      flag: log.flag,
      category: matched?.category ?? 'General Trade',
      campaignId: campaign.id,
      campaignName: campaign.name,
      subject: log.renderedSubject,
      status: 'awaiting_reply',
      unreadCount: 0,
      lastUpdated: nowLabel,
      messages: [
        {
          id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          senderName: `${senderCompany.senderName} (${senderCompany.name})`,
          senderEmail: senderCompany.senderEmail,
          toEmail: log.email,
          subject: log.renderedSubject,
          body: log.renderedBody,
          timestamp: log.sentAt ?? nowLabel,
          direction: 'outbound',
          isUnread: false,
        },
      ],
    };
  });
}

export function computeResponseAnalytics(threads: MailThread[]): ResponseAnalyticsSummary {
  const totalSent = threads.length;
  let totalReplied = 0;
  let hotLeads = 0;
  let awaitingReply = 0;

  const countryMap = new Map<string, CountryResponseStat>();

  for (const thread of threads) {
    const replied = thread.status === 'replied' || thread.status === 'hot_lead';
    if (replied) totalReplied += 1;
    else awaitingReply += 1;
    if (thread.status === 'hot_lead') hotLeads += 1;

    const existing = countryMap.get(thread.country) ?? {
      country: thread.country,
      flag: thread.flag,
      sent: 0,
      replied: 0,
      hotLeads: 0,
      ratePct: 0,
    };
    existing.sent += 1;
    if (replied) existing.replied += 1;
    if (thread.status === 'hot_lead') existing.hotLeads += 1;
    existing.ratePct = existing.sent > 0 ? Math.round((existing.replied / existing.sent) * 100) : 0;
    countryMap.set(thread.country, existing);
  }

  const responseRatePct =
    totalSent > 0 ? Math.round((totalReplied / totalSent) * 1000) / 10 : 0;

  const byCountry = Array.from(countryMap.values()).sort((a, b) => b.replied - a.replied || b.sent - a.sent);

  return {
    totalSent,
    totalReplied,
    hotLeads,
    awaitingReply,
    responseRatePct,
    byCountry,
  };
}

const SAMPLE_REPLY_BODIES = [
  {
    status: 'hot_lead' as const,
    text: (t: MailThread) =>
      `Dear Export Team,\n\nThank you for sending the latest pricing for ${t.country}. We are actively finalizing our next order for ${t.category} and would like a formal Proforma Invoice for 1x40ft HC container CIF to our port.\n\nPlease confirm lead time and payment terms (30% advance / 70% CAD).\n\nBest regards,\n${t.buyerName}\n${t.companyName}`,
  },
  {
    status: 'replied' as const,
    text: (t: MailThread) =>
      `Hello,\n\nWe received your catalog at ${t.companyName}. Could you share your updated MOQ, carton weight specs, and SGS inspection certificate samples for ${t.category}?\n\nRegards,\n${t.buyerName}`,
  },
  {
    status: 'hot_lead' as const,
    text: (t: MailThread) =>
      `Hi,\n\nGood timing — we need priority vessel allocation into ${t.country} next week. Please call or reply with your best FOB price for 2x20ft containers.\n\nThanks,\n${t.buyerName}\n${t.companyName}`,
  },
];

export function generateSimulatedReplies(
  existingThreads: MailThread[],
  clients: ClientRecord[],
  activeCompany: SenderCompanyProfile
): MailThread[] {
  let working = [...existingThreads];

  // If user has no sent threads yet, seed outbound threads from up to 8 buyers so demo works immediately
  if (working.length === 0 && clients.length > 0) {
    const seedClients = clients.filter((c) => c.emailValid).slice(0, 8);
    working = seedClients.map((c, idx) => ({
      id: `thread-demo-${c.id}`,
      clientId: c.id,
      buyerEmail: c.email,
      buyerName: c.contactName,
      companyName: c.companyName,
      country: c.country,
      flag: c.flag,
      category: c.category,
      subject: `FOB/CIF Export Quotation for ${c.country} — ${activeCompany.name}`,
      status: 'awaiting_reply',
      unreadCount: 0,
      lastUpdated: `${10 + idx}:00 AM`,
      messages: [
        {
          id: `msg-seed-${c.id}`,
          senderName: `${activeCompany.senderName} (${activeCompany.name})`,
          senderEmail: activeCompany.senderEmail,
          toEmail: c.email,
          subject: `FOB/CIF Export Quotation for ${c.country} — ${activeCompany.name}`,
          body: `Dear ${c.contactName},\n\nSharing our latest export container pricing for ${c.companyName} (${c.country}) across ${c.category}.\n\n${activeCompany.signature}`,
          timestamp: `${10 + idx}:00 AM`,
          direction: 'outbound',
        },
      ],
    }));
  }

  const awaiting = working.filter((t) => t.status === 'awaiting_reply');
  if (awaiting.length === 0) return working;

  // Pick roughly 40% (at least 1, up to 4) of awaiting threads to reply
  const targetCount = Math.min(4, Math.max(1, Math.ceil(awaiting.length * 0.4)));
  const selectedIds = new Set(awaiting.slice(0, targetCount).map((t) => t.id));
  const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  let templateIdx = 0;
  return working.map((thread) => {
    if (!selectedIds.has(thread.id)) return thread;
    const tpl = SAMPLE_REPLY_BODIES[templateIdx % SAMPLE_REPLY_BODIES.length];
    templateIdx += 1;

    return {
      ...thread,
      status: tpl.status,
      unreadCount: thread.unreadCount + 1,
      lastUpdated: nowLabel,
      messages: [
        ...thread.messages,
        {
          id: `reply-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          senderName: `${thread.buyerName} (${thread.companyName})`,
          senderEmail: thread.buyerEmail,
          toEmail: activeCompany.senderEmail,
          subject: `Re: ${thread.subject}`,
          body: tpl.text(thread),
          timestamp: nowLabel,
          direction: 'inbound',
          isUnread: true,
        },
      ],
    };
  });
}

// --- Live Google Gmail API Helpers (when user supplies a Google OAuth Client ID) ---

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: { access_token?: string; error?: string }) => void;
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
        };
      };
    };
  }
}

export function loadGoogleIdentityScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In script.')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Sign-In script.'));
    document.head.appendChild(script);
  });
}

export async function requestGmailOAuthToken(clientId: string): Promise<{ accessToken: string; email: string }> {
  await loadGoogleIdentityScript();
  if (!window.google?.accounts?.oauth2) {
    throw new Error('Google Identity Services could not initialize.');
  }

  const accessToken = await new Promise<string>((resolve, reject) => {
    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: clientId.trim(),
      scope: 'https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.send',
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(new Error(response.error || 'Google authorization was cancelled.'));
          return;
        }
        resolve(response.access_token);
      },
    });
    client.requestAccessToken({ prompt: 'consent' });
  });

  const profileRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const profileJson = (await profileRes.json()) as { emailAddress?: string };

  return {
    accessToken,
    email: profileJson.emailAddress || 'Connected Gmail Account',
  };
}

function decodeBase64Url(input: string): string {
  try {
    const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = atob(base64);
    return decodeURIComponent(escape(decoded));
  } catch {
    return '';
  }
}

export async function syncLiveGmailMessages(
  accessToken: string,
  clients: ClientRecord[],
  existingThreads: MailThread[]
): Promise<MailThread[]> {
  const listRes = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=25',
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!listRes.ok) {
    throw new Error(`Gmail API returned HTTP ${listRes.status}. Please reconnect.`);
  }
  const listData = (await listRes.json()) as { messages?: Array<{ id: string }> };
  const ids = listData.messages ?? [];
  const clientByEmail = new Map(clients.map((c) => [c.email.toLowerCase(), c]));
  const threadMap = new Map(existingThreads.map((t) => [t.buyerEmail.toLowerCase(), t]));

  for (const item of ids.slice(0, 15)) {
    const msgRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${item.id}?format=full`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!msgRes.ok) continue;
    const msgJson = (await msgRes.json()) as {
      id: string;
      snippet?: string;
      labelIds?: string[];
      payload?: {
        headers?: Array<{ name: string; value: string }>;
        body?: { data?: string };
        parts?: Array<{ mimeType?: string; body?: { data?: string } }>;
      };
    };

    const headers = msgJson.payload?.headers ?? [];
    const getHeader = (n: string) =>
      headers.find((h) => h.name.toLowerCase() === n.toLowerCase())?.value ?? '';

    const fromRaw = getHeader('From');
    const toRaw = getHeader('To');
    const subject = getHeader('Subject') || '(No Subject)';
    const dateRaw = getHeader('Date');

    const emailMatch = fromRaw.match(/<([^>]+)>/) || fromRaw.match(/([^\s]+@[^\s]+)/);
    const fromEmail = (emailMatch?.[1] ?? fromRaw).trim().toLowerCase();
    const matchedClient = clientByEmail.get(fromEmail);
    const isSent = msgJson.labelIds?.includes('SENT') ?? false;

    const textPart =
      msgJson.payload?.parts?.find((p) => p.mimeType === 'text/plain')?.body?.data ||
      msgJson.payload?.body?.data ||
      '';
    const bodyText = decodeBase64Url(textPart) || msgJson.snippet || '';

    const buyerKey = isSent ? toRaw.toLowerCase() : fromEmail;
    const existing = threadMap.get(buyerKey);

    const newMsg = {
      id: `gmail-${msgJson.id}`,
      senderName: fromRaw,
      senderEmail: fromEmail,
      toEmail: toRaw,
      subject,
      body: bodyText,
      timestamp: dateRaw ? new Date(dateRaw).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent',
      direction: (isSent ? 'outbound' : 'inbound') as 'outbound' | 'inbound',
      isUnread: msgJson.labelIds?.includes('UNREAD') ?? false,
    };

    if (existing) {
      if (!existing.messages.some((m) => m.id === newMsg.id)) {
        const hasInbound = newMsg.direction === 'inbound';
        threadMap.set(buyerKey, {
          ...existing,
          status: hasInbound ? 'replied' : existing.status,
          unreadCount: hasInbound ? existing.unreadCount + 1 : existing.unreadCount,
          lastUpdated: newMsg.timestamp,
          messages: [...existing.messages, newMsg],
        });
      }
    } else if (matchedClient || !isSent) {
      threadMap.set(buyerKey, {
        id: `thread-gmail-${msgJson.id}`,
        clientId: matchedClient?.id,
        buyerEmail: matchedClient?.email ?? fromEmail,
        buyerName: matchedClient?.contactName ?? fromRaw.split('<')[0].trim(),
        companyName: matchedClient?.companyName ?? 'External Sender',
        country: matchedClient?.country ?? 'Global',
        flag: matchedClient?.flag ?? '🌐',
        category: matchedClient?.category ?? 'Trade Inquiry',
        subject,
        status: isSent ? 'awaiting_reply' : 'replied',
        unreadCount: newMsg.isUnread ? 1 : 0,
        lastUpdated: newMsg.timestamp,
        messages: [newMsg],
      });
    }
  }

  return Array.from(threadMap.values());
}

export async function sendViaGmailApi(
  accessToken: string,
  to: string,
  subject: string,
  body: string
): Promise<void> {
  const mime = [
    `To: ${to}`,
    `Subject: ${subject}`,
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    body,
  ].join('\r\n');

  const encoded = btoa(unescape(encodeURIComponent(mime)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: encoded }),
  });

  if (!res.ok) {
    throw new Error(`Failed to send via Gmail API (HTTP ${res.status}).`);
  }
}
