export interface ClientRecord {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  country: string;
  region: TradeRegion;
  flag: string;
  category: string;
  portOrCity: string;
  phone: string;
  emailValid: boolean;
  rawRow?: Record<string, string>;
}

export type TradeRegion =
  | 'Middle East'
  | 'North America'
  | 'Europe'
  | 'Asia-Pacific'
  | 'Africa'
  | 'South America'
  | 'Global';

export interface CountrySegment {
  country: string;
  flag: string;
  region: TradeRegion;
  accentColor: string;
  clients: ClientRecord[];
  uniqueCompanies: string[];
  validEmailCount: number;
  invalidEmailCount: number;
  topCategories: string[];
}

export interface CategorySegment {
  category: string;
  clients: ClientRecord[];
  countries: string[];
  uniqueCompanies: string[];
  validEmailCount: number;
  invalidEmailCount: number;
}

export interface UploadDedupStats {
  rawRows: number;
  uniqueClients: number;
  mergedDuplicates: number;
  invalidEmails: number;
}

export interface ColumnMapping {
  companyName: string;
  contactName: string;
  email: string;
  country: string;
  category: string;
  portOrCity: string;
  phone: string;
}

export interface ParsedSheetRaw {
  fileName: string;
  sheetNames: string[];
  activeSheet: string;
  headers: string[];
  rows: Record<string, string>[];
  detectedMapping: ColumnMapping;
}

export interface SenderCompanyProfile {
  id: string;
  name: string;
  tagline: string;
  senderName: string;
  senderEmail: string;
  phone: string;
  website: string;
  address: string;
  iecOrLicense: string;
  accentHex: string;
  signature: string;
}

export interface EmailTemplate {
  id: string;
  name: string;
  badge: string;
  description: string;
  subject: string;
  body: string;
  isCustom?: boolean;
}

export type DispatchStatus = 'queued' | 'sending' | 'sent' | 'failed';

export interface CampaignRecipientLog {
  clientId: string;
  companyName: string;
  contactName: string;
  email: string;
  country: string;
  flag: string;
  status: DispatchStatus;
  renderedSubject: string;
  renderedBody: string;
  sentAt?: string;
  errorMessage?: string;
}

export interface CampaignRecord {
  id: string;
  name: string;
  createdAt: string;
  senderCompanyId: string;
  senderCompanyName: string;
  targetCountries: string[];
  targetCompanyCount: number;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  subjectTemplate: string;
  logs: CampaignRecipientLog[];
}

export type ActiveTab = 'dashboard' | 'excel-hub' | 'buyers' | 'composer' | 'inbox' | 'companies';

export type ThreadStatus = 'awaiting_reply' | 'replied' | 'hot_lead';

export interface MailThreadMessage {
  id: string;
  senderName: string;
  senderEmail: string;
  toEmail: string;
  subject: string;
  body: string;
  timestamp: string;
  direction: 'outbound' | 'inbound';
  isUnread?: boolean;
}

export interface MailThread {
  id: string;
  clientId?: string;
  buyerEmail: string;
  buyerName: string;
  companyName: string;
  country: string;
  flag: string;
  category: string;
  campaignId?: string;
  campaignName?: string;
  subject: string;
  status: ThreadStatus;
  unreadCount: number;
  lastUpdated: string;
  messages: MailThreadMessage[];
}

export interface GmailConnectionState {
  connected: boolean;
  mode: 'disconnected' | 'demo' | 'live_gmail';
  emailAddress: string;
  googleClientId: string;
  accessToken?: string;
  lastSyncedAt?: string;
}
