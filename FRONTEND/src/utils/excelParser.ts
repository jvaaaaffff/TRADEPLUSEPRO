import type {
  ClientRecord,
  ColumnMapping,
  ParsedSheetRaw,
  UploadDedupStats,
} from '../types/trade';
import { resolveCountryMeta } from './countryUtils';

async function getXlsx() {
  return await import('xlsx');
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

function normalizeNameKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/\b(pvt|ltd|llc|inc|gmbh|co|corp|limited|llp)\b\.?/g, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

function mergeCategoryStrings(existing: string, incoming: string): string {
  const parts = new Set(
    [existing, incoming]
      .flatMap((str) => str.split(','))
      .map((s) => s.trim())
      .filter((s) => s && s !== 'General Trade')
  );
  if (parts.size === 0) return 'General Trade';
  return Array.from(parts).join(', ');
}

const HEADER_KEYWORDS: Record<keyof ColumnMapping, string[]> = {
  companyName: ['company', 'firm', 'buyer', 'importer', 'organization', 'business', 'client company', 'party'],
  contactName: ['contact', 'person', 'name', 'buyer name', 'representative', 'pic', 'manager', 'director'],
  email: ['email', 'e-mail', 'mail', 'email address', 'contact email'],
  country: ['country', 'nation', 'destination', 'market', 'territory', 'land'],
  category: ['category', 'product', 'commodity', 'hs code', 'goods', 'sector', 'industry', 'item'],
  portOrCity: ['city', 'port', 'destination port', 'state', 'location', 'hub'],
  phone: ['phone', 'mobile', 'tel', 'whatsapp', 'contact no', 'telephone'],
};

export function autoDetectMapping(headers: string[]): ColumnMapping {
  const pickHeader = (field: keyof ColumnMapping): string => {
    const keywords = HEADER_KEYWORDS[field];
    let bestHeader = '';
    let bestScore = 0;

    for (const header of headers) {
      const normalized = header.toLowerCase().trim();
      let score = 0;
      for (const kw of keywords) {
        if (normalized === kw) score = Math.max(score, 100);
        else if (normalized.includes(kw)) score = Math.max(score, 60 + kw.length);
      }
      if (field === 'contactName' && normalized.includes('company')) {
        score = Math.min(score, 10);
      }
      if (score > bestScore) {
        bestScore = score;
        bestHeader = header;
      }
    }
    return bestHeader;
  };

  return {
    companyName: pickHeader('companyName'),
    contactName: pickHeader('contactName'),
    email: pickHeader('email'),
    country: pickHeader('country'),
    category: pickHeader('category'),
    portOrCity: pickHeader('portOrCity'),
    phone: pickHeader('phone'),
  };
}

export async function parseExcelFile(file: File, sheetNameOverride?: string): Promise<ParsedSheetRaw> {
  const XLSX = await getXlsx();
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const activeSheet = sheetNameOverride && workbook.SheetNames.includes(sheetNameOverride)
    ? sheetNameOverride
    : workbook.SheetNames[0];

  if (!activeSheet) {
    throw new Error('The uploaded spreadsheet has no readable worksheets.');
  }

  const worksheet = workbook.Sheets[activeSheet];
  const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    defval: '',
    raw: false,
  });

  if (rawObjects.length === 0) {
    throw new Error(`Worksheet "${activeSheet}" is empty. Please upload a sheet with client rows.`);
  }

  const headerSet = new Set<string>();
  const rows: Record<string, string>[] = rawObjects.map((obj) => {
    const cleanRow: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj)) {
      const trimmedKey = k.trim();
      if (!trimmedKey || trimmedKey.startsWith('__EMPTY')) continue;
      headerSet.add(trimmedKey);
      cleanRow[trimmedKey] = String(v ?? '').trim();
    }
    return cleanRow;
  });

  const headers = Array.from(headerSet);
  const detectedMapping = autoDetectMapping(headers);

  return {
    fileName: file.name,
    sheetNames: workbook.SheetNames,
    activeSheet,
    headers,
    rows,
    detectedMapping,
  };
}

/**
 * Deduplicates and merges duplicate client rows cleanly:
 * - If 2-3 rows share the same email OR same normalized Company+Country OR same normalized Contact+Company,
 *   they are merged into ONE buyer record, combining product categories and filling missing city/phone fields.
 */
export function deduplicateClients(rawClients: ClientRecord[]): {
  clients: ClientRecord[];
  stats: UploadDedupStats;
} {
  const emailIndex = new Map<string, number>();
  const companyCountryIndex = new Map<string, number>();
  const contactCompanyIndex = new Map<string, number>();
  const merged: ClientRecord[] = [];
  let mergedDuplicates = 0;

  for (const incoming of rawClients) {
    const emailKey = incoming.email.trim().toLowerCase();
    const companyKey = normalizeNameKey(incoming.companyName);
    const contactKey = normalizeNameKey(incoming.contactName);
    const countryKey = incoming.country.toLowerCase();

    const compCountryKey = companyKey ? `${companyKey}|${countryKey}` : '';
    const contCompKey =
      contactKey && contactKey !== 'procurementteam' && companyKey
        ? `${contactKey}|${companyKey}`
        : '';

    let matchIdx: number | undefined;
    if (emailKey && emailIndex.has(emailKey)) {
      matchIdx = emailIndex.get(emailKey);
    } else if (compCountryKey && companyCountryIndex.has(compCountryKey)) {
      matchIdx = companyCountryIndex.get(compCountryKey);
    } else if (contCompKey && contactCompanyIndex.has(contCompKey)) {
      matchIdx = contactCompanyIndex.get(contCompKey);
    }

    if (matchIdx !== undefined) {
      mergedDuplicates += 1;
      const existing = merged[matchIdx];
      const bestEmail = existing.emailValid
        ? existing.email
        : incoming.emailValid
        ? incoming.email
        : existing.email || incoming.email;

      merged[matchIdx] = {
        ...existing,
        email: bestEmail,
        emailValid: isValidEmail(bestEmail),
        contactName:
          existing.contactName !== 'Procurement Team'
            ? existing.contactName
            : incoming.contactName,
        category: mergeCategoryStrings(existing.category, incoming.category),
        portOrCity:
          existing.portOrCity !== 'Main Port' ? existing.portOrCity : incoming.portOrCity,
        phone: existing.phone !== '—' ? existing.phone : incoming.phone,
      };
      continue;
    }

    const idx = merged.length;
    merged.push(incoming);
    if (emailKey) emailIndex.set(emailKey, idx);
    if (compCountryKey) companyCountryIndex.set(compCountryKey, idx);
    if (contCompKey) contactCompanyIndex.set(contCompKey, idx);
  }

  return {
    clients: merged,
    stats: {
      rawRows: rawClients.length,
      uniqueClients: merged.length,
      mergedDuplicates,
      invalidEmails: merged.filter((c) => !c.emailValid).length,
    },
  };
}

export function buildClientsWithDedup(
  rows: Record<string, string>[],
  mapping: ColumnMapping
): { clients: ClientRecord[]; stats: UploadDedupStats } {
  const rawList: ClientRecord[] = [];

  rows.forEach((row, idx) => {
    const companyName = (mapping.companyName ? row[mapping.companyName] : '') || 'Unnamed Buyer';
    const contactName = (mapping.contactName ? row[mapping.contactName] : '') || 'Procurement Team';
    const email = (mapping.email ? row[mapping.email] : '').trim();
    const rawCountry = (mapping.country ? row[mapping.country] : '').trim();
    const category = (mapping.category ? row[mapping.category] : '') || 'General Trade';
    const portOrCity = (mapping.portOrCity ? row[mapping.portOrCity] : '') || 'Main Port';
    const phone = (mapping.phone ? row[mapping.phone] : '') || '—';

    if (!email && companyName === 'Unnamed Buyer' && !rawCountry) return;

    const meta = resolveCountryMeta(rawCountry);
    rawList.push({
      id: `client-${idx + 1}-${Math.random().toString(36).slice(2, 6)}`,
      companyName: companyName.trim(),
      contactName: contactName.trim(),
      email,
      country: meta.canonical,
      region: meta.region,
      flag: meta.flag,
      category: category.trim(),
      portOrCity: portOrCity.trim(),
      phone: phone.trim(),
      emailValid: isValidEmail(email),
    });
  });

  return deduplicateClients(rawList);
}

export function buildClientsFromRows(
  rows: Record<string, string>[],
  mapping: ColumnMapping
): ClientRecord[] {
  return buildClientsWithDedup(rows, mapping).clients;
}

const SAMPLE_EXCEL_ROWS = [
  { 'Company Name': 'Al-Futtaim Global Imports', 'Contact Person': 'Tariq Al Mansoor', Email: 'tariq.mansoor@alfuttaim-trade.ae', Country: 'UAE', City: 'Dubai (Jebel Ali)', Category: 'Spices & Agro', Phone: '+971 50 441 8821' },
  // Intentional duplicate company/name to demonstrate automatic merging
  { 'Company Name': 'Al-Futtaim Global Imports LLC', 'Contact Person': 'Tariq Al Mansoor', Email: 'tariq.mansoor@alfuttaim-trade.ae', Country: 'Dubai', City: 'Dubai (Jebel Ali)', Category: 'Basmati & Grains', Phone: '+971 50 441 8821' },
  { 'Company Name': 'Emirates Oasis Trading LLC', 'Contact Person': 'Fatima Zahra', Email: 'procurement@emiratesoasis.ae', Country: 'United Arab Emirates', City: 'Abu Dhabi', Category: 'Textiles & Apparel', Phone: '+971 52 912 3004' },
  { 'Company Name': 'Gulf Horizon Foodstuff', 'Contact Person': 'Rashid Bin Saeed', Email: 'rashid@gulfhorizon.ae', Country: 'UAE', City: 'Sharjah', Category: 'Basmati & Grains', Phone: '+971 55 782 1190' },
  { 'Company Name': 'Desert Pearl Logistics', 'Contact Person': 'Nadia Kareem', Email: 'nadia@desertpearl-uae.com', Country: 'UAE', City: 'Dubai', Category: 'Packaging Materials', Phone: '+971 56 301 4455' },

  { 'Company Name': 'Atlantic Fresh Foods Inc.', 'Contact Person': 'Michael Donovan', Email: 'mdonovan@atlanticfreshfoods.com', Country: 'USA', City: 'Newark Port, NJ', Category: 'Spices & Agro', Phone: '+1 201 555 0143' },
  { 'Company Name': 'Pacific Rim Importers', 'Contact Person': 'Elena Rostova', Email: 'elena@pacificrimimports.us', Country: 'United States', City: 'Los Angeles, CA', Category: 'Ceramic & Marble', Phone: '+1 310 555 0198' },
  { 'Company Name': 'Liberty Retail Sourcing', 'Contact Person': 'David Vance', Email: 'dvance@libertyretail.com', Country: 'USA', City: 'Houston, TX', Category: 'Textiles & Apparel', Phone: '+1 713 555 0166' },
  { 'Company Name': 'Midwest Industrial Supply', 'Contact Person': 'Sarah Jenkins', Email: 's.jenkins@midwestind.com', Country: 'US', City: 'Chicago, IL', Category: 'Auto Components', Phone: '+1 312 555 0112' },

  { 'Company Name': 'Hanseatic Trade GmbH', 'Contact Person': 'Lukas Weber', Email: 'l.weber@hanseatic-trade.de', Country: 'Germany', City: 'Hamburg Port', Category: 'Auto Components', Phone: '+49 40 5551 290' },
  { 'Company Name': 'Rheinland Agro Import', 'Contact Person': 'Hannah Becker', Email: 'h.becker@rheinland-agro.de', Country: 'Germany', City: 'Frankfurt', Category: 'Spices & Agro', Phone: '+49 69 5558 411' },
  { 'Company Name': 'Bavaria Textile Group', 'Contact Person': 'Stefan Kraus', Email: 'sourcing@bavariatextile.de', Country: 'Germany', City: 'Munich', Category: 'Textiles & Apparel', Phone: '+49 89 5552 874' },

  { 'Company Name': 'Thames Valley Merchants', 'Contact Person': 'Oliver Grant', Email: 'oliver.grant@thamesmerchants.co.uk', Country: 'UK', City: 'London Gateway', Category: 'Basmati & Grains', Phone: '+44 20 7946 0321' },
  { 'Company Name': 'Albion Fine Sourcing Ltd', 'Contact Person': 'Charlotte Hughes', Email: 'chughes@albionsourcing.co.uk', Country: 'United Kingdom', City: 'Felixstowe', Category: 'Spices & Agro', Phone: '+44 1394 555 812' },
  { 'Company Name': 'Manchester Homewares', 'Contact Person': 'Liam Patel', Email: 'liam@manchesterhome.co.uk', Country: 'UK', City: 'Manchester', Category: 'Ceramic & Marble', Phone: '+44 161 555 0921' },

  { 'Company Name': 'Merlion Straits Trading', 'Contact Person': 'Wei Ming Tan', Email: 'weiming@merlionstraits.sg', Country: 'Singapore', City: 'Tuas Port', Category: 'Packaging Materials', Phone: '+65 6555 3490' },
  { 'Company Name': 'ASEAN Pantry Distributors', 'Contact Person': 'Priya Nair', Email: 'priya.nair@aseanpantry.sg', Country: 'Singapore', City: 'Jurong', Category: 'Spices & Agro', Phone: '+65 6555 8823' },
  { 'Company Name': 'Lion City Apparel Hub', 'Contact Person': 'Marcus Lim', Email: 'marcus@lioncityapparel.sg', Country: 'Singapore', City: 'Singapore', Category: 'Textiles & Apparel', Phone: '+65 6555 1109' },

  { 'Company Name': 'Riyadh Crown Enterprises', 'Contact Person': 'Faisal Al-Harbi', Email: 'faisal@riyadhcrown.sa', Country: 'Saudi Arabia', City: 'Jeddah Islamic Port', Category: 'Basmati & Grains', Phone: '+966 50 555 4120' },
  { 'Company Name': 'Red Sea Construction Mart', 'Contact Person': 'Omar Al-Zahrani', Email: 'omar.z@redseamart.sa', Country: 'KSA', City: 'Dammam', Category: 'Ceramic & Marble', Phone: '+966 55 555 7718' },

  { 'Company Name': 'Southern Cross Imports', 'Contact Person': 'Jack Cooper', Email: 'jcooper@southerncross.com.au', Country: 'Australia', City: 'Sydney (Port Botany)', Category: 'Auto Components', Phone: '+61 2 5550 4312' },
  { 'Company Name': 'Melbourne Gourmet Supply', 'Contact Person': 'Chloe Bennett', Email: 'chloe@melbournegourmet.com.au', Country: 'Australia', City: 'Melbourne', Category: 'Spices & Agro', Phone: '+61 3 5550 9876' },
];

export function getSampleDataset(): {
  fileName: string;
  headers: string[];
  rows: Record<string, string>[];
  mapping: ColumnMapping;
  clients: ClientRecord[];
  stats: UploadDedupStats;
} {
  const headers = Object.keys(SAMPLE_EXCEL_ROWS[0]);
  const mapping = autoDetectMapping(headers);
  const { clients, stats } = buildClientsWithDedup(SAMPLE_EXCEL_ROWS, mapping);

  return {
    fileName: 'Global_Buyers_Master_2026.xlsx',
    headers,
    rows: SAMPLE_EXCEL_ROWS,
    mapping,
    clients,
    stats,
  };
}

export function generateBulk1200DemoDataset(): {
  fileName: string;
  clients: ClientRecord[];
  stats: UploadDedupStats;
} {
  const markets = [
    { country: 'UAE', city: 'Dubai (Jebel Ali)', domain: 'ae', prefix: '+971 50' },
    { country: 'USA', city: 'Newark Port, NJ', domain: 'com', prefix: '+1 201' },
    { country: 'Germany', city: 'Hamburg Port', domain: 'de', prefix: '+49 40' },
    { country: 'UK', city: 'London Gateway', domain: 'co.uk', prefix: '+44 20' },
    { country: 'Singapore', city: 'Tuas Port', domain: 'sg', prefix: '+65 65' },
    { country: 'Saudi Arabia', city: 'Jeddah Port', domain: 'sa', prefix: '+966 50' },
    { country: 'Australia', city: 'Sydney Port', domain: 'com.au', prefix: '+61 2' },
    { country: 'Netherlands', city: 'Rotterdam Port', domain: 'nl', prefix: '+31 10' },
    { country: 'Canada', city: 'Vancouver Port', domain: 'ca', prefix: '+1 604' },
    { country: 'Japan', city: 'Yokohama Port', domain: 'jp', prefix: '+81 3' },
    { country: 'Kenya', city: 'Mombasa Port', domain: 'co.ke', prefix: '+254 70' },
    { country: 'Brazil', city: 'Santos Port', domain: 'com.br', prefix: '+55 11' },
  ];
  const categories = [
    'Spices & Agro',
    'Basmati & Grains',
    'Textiles & Apparel',
    'Auto Components',
    'Ceramic & Marble',
    'Packaging Materials',
    'Pharmaceuticals',
    'Solar & Electricals',
  ];
  const companyPrefixes = ['Global', 'Apex', 'Meridian', 'Crown', 'Pacific', 'Atlas', 'Vanguard', 'Oasis', 'Horizon', 'Sterling'];
  const companySuffixes = ['Imports', 'Trading Co.', 'Supply Hub', 'Merchants', 'Distribution', 'Enterprises'];
  const firstNames = ['Tariq', 'Elena', 'Lukas', 'Oliver', 'Priya', 'Faisal', 'Hannah', 'David', 'Wei', 'Carlos', 'Amina', 'Marcus'];
  const lastNames = ['Mansoor', 'Rostova', 'Weber', 'Grant', 'Nair', 'Harbi', 'Becker', 'Vance', 'Tan', 'Silva', 'Kareem', 'Lim'];

  const rawRows: Record<string, string>[] = [];
  for (let i = 1; i <= 1200; i++) {
    const m = markets[i % markets.length];
    const cat = categories[i % categories.length];
    const comp = `${companyPrefixes[i % companyPrefixes.length]} ${companySuffixes[(i * 3) % companySuffixes.length]} #${i}`;
    const contact = `${firstNames[i % firstNames.length]} ${lastNames[(i * 5) % lastNames.length]}`;
    const email = `buyer${i}@${companyPrefixes[i % companyPrefixes.length].toLowerCase()}${i}.${m.domain}`;
    const phone = `${m.prefix} ${String(100000 + (i * 73) % 899999)}`;

    rawRows.push({
      'Company Name': comp,
      'Contact Person': contact,
      Email: email,
      Country: m.country,
      City: m.city,
      Category: cat,
      Phone: phone,
    });

    // Inject 60 realistic duplicate rows (same buyer with second category) to showcase dedup merge
    if (i <= 60) {
      rawRows.push({
        'Company Name': `${comp} LLC`,
        'Contact Person': contact,
        Email: email,
        Country: m.country,
        City: m.city,
        Category: categories[(i + 2) % categories.length],
        Phone: phone,
      });
    }
  }

  const headers = Object.keys(rawRows[0]);
  const mapping = autoDetectMapping(headers);
  const { clients, stats } = buildClientsWithDedup(rawRows, mapping);

  return {
    fileName: 'Global_1200_Buyers_Database.xlsx',
    clients,
    stats,
  };
}

export async function downloadSampleExcelTemplate(): Promise<void> {
  const XLSX = await getXlsx();
  const worksheet = XLSX.utils.json_to_sheet(SAMPLE_EXCEL_ROWS);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'International Clients');
  XLSX.writeFile(workbook, 'Import_Export_Clients_Template.xlsx');
}

export async function exportClientsToExcel(clients: ClientRecord[], label: string): Promise<void> {
  const XLSX = await getXlsx();
  const rows = clients.map((c) => ({
    Country: c.country,
    Region: c.region,
    'Company Name': c.companyName,
    'Contact Person': c.contactName,
    Email: c.email,
    Category: c.category,
    'Port / City': c.portOrCity,
    Phone: c.phone,
    'Email Status': c.emailValid ? 'Valid' : 'Needs Review',
  }));
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Segmented Clients');
  const safeName = label.replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '') || 'Clients';
  XLSX.writeFile(workbook, `${safeName}_Export.xlsx`);
}
