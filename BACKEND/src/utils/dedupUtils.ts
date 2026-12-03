import { resolveCountryMeta } from './countryUtils.js';

export interface IncomingClientInput {
  companyName: string;
  contactName?: string;
  email?: string;
  country: string;
  category?: string;
  portOrCity?: string;
  phone?: string;
  sourceFile?: string;
}

export interface NormalizedClientData {
  dedupKey: string;
  companyName: string;
  contactName: string;
  email: string;
  country: string;
  region: string;
  flag: string;
  category: string;
  categories: string[];
  portOrCity: string;
  phone: string;
  emailValid: boolean;
  sourceFile: string;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function normalizeNameKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/\b(pvt|ltd|llc|inc|gmbh|co|corp|limited|llp)\b\.?/g, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

export function splitCategories(input: string): string[] {
  const parts = input
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s && s !== 'General Trade');
  return parts.length > 0 ? Array.from(new Set(parts)) : ['General Trade'];
}

export function computeDedupKey(input: {
  email: string;
  companyName: string;
  country: string;
}): string {
  const cleanEmail = input.email.trim().toLowerCase();
  if (cleanEmail) {
    return `email:${cleanEmail}`;
  }
  const compKey = normalizeNameKey(input.companyName) || 'unnamed';
  const countryKey = input.country.trim().toLowerCase() || 'global';
  return `comp:${compKey}|${countryKey}`;
}

export function deduplicateIncomingClients(rows: IncomingClientInput[]): {
  clients: NormalizedClientData[];
  stats: {
    rawRows: number;
    uniqueClients: number;
    mergedDuplicates: number;
    invalidEmails: number;
  };
} {
  const emailIndex = new Map<string, number>();
  const companyCountryIndex = new Map<string, number>();
  const contactCompanyIndex = new Map<string, number>();
  const merged: NormalizedClientData[] = [];
  let mergedDuplicates = 0;

  for (const row of rows) {
    const meta = resolveCountryMeta(row.country);
    const companyName = (row.companyName || '').trim() || 'Unnamed Buyer';
    const contactName = (row.contactName || '').trim() || 'Procurement Team';
    const email = (row.email || '').trim().toLowerCase();
    const cats = splitCategories(row.category || 'General Trade');
    const portOrCity = (row.portOrCity || '').trim() || 'Main Port';
    const phone = (row.phone || '').trim() || '—';
    const sourceFile = (row.sourceFile || '').trim();

    const compKey = normalizeNameKey(companyName);
    const contKey = normalizeNameKey(contactName);
    const countryKey = meta.canonical.toLowerCase();
    const compCountryKey = compKey ? `${compKey}|${countryKey}` : '';
    const contCompKey =
      contKey && contKey !== 'procurementteam' && compKey
        ? `${contKey}|${compKey}`
        : '';

    let matchIdx: number | undefined;
    if (email && emailIndex.has(email)) {
      matchIdx = emailIndex.get(email);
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
        : isValidEmail(email)
        ? email
        : existing.email || email;

      const combinedCats = Array.from(
        new Set([
          ...existing.categories.filter((c) => c !== 'General Trade'),
          ...cats.filter((c) => c !== 'General Trade'),
        ])
      );
      const finalCats = combinedCats.length > 0 ? combinedCats : ['General Trade'];

      merged[matchIdx] = {
        ...existing,
        email: bestEmail,
        emailValid: isValidEmail(bestEmail),
        dedupKey: computeDedupKey({
          email: bestEmail,
          companyName: existing.companyName,
          country: existing.country,
        }),
        contactName:
          existing.contactName !== 'Procurement Team'
            ? existing.contactName
            : contactName,
        categories: finalCats,
        category: finalCats.join(', '),
        portOrCity: existing.portOrCity !== 'Main Port' ? existing.portOrCity : portOrCity,
        phone: existing.phone !== '—' ? existing.phone : phone,
      };
      continue;
    }

    const idx = merged.length;
    merged.push({
      dedupKey: computeDedupKey({
        email,
        companyName,
        country: meta.canonical,
      }),
      companyName,
      contactName,
      email,
      country: meta.canonical,
      region: meta.region,
      flag: meta.flag,
      categories: cats,
      category: cats.join(', '),
      portOrCity,
      phone,
      emailValid: isValidEmail(email),
      sourceFile,
    });

    if (email) emailIndex.set(email, idx);
    if (compCountryKey) companyCountryIndex.set(compCountryKey, idx);
    if (contCompKey) contactCompanyIndex.set(contCompKey, idx);
  }

  return {
    clients: merged,
    stats: {
      rawRows: rows.length,
      uniqueClients: merged.length,
      mergedDuplicates,
      invalidEmails: merged.filter((c) => !c.emailValid).length,
    },
  };
}
