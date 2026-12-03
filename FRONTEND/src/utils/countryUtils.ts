import type {
  CategorySegment,
  ClientRecord,
  CountrySegment,
  TradeRegion,
} from '../types/trade';

interface CountryMeta {
  canonical: string;
  flag: string;
  region: TradeRegion;
  accent: string;
}

const COUNTRY_LOOKUP: Record<string, CountryMeta> = {
  usa: { canonical: 'United States', flag: '🇺🇸', region: 'North America', accent: 'from-blue-500 to-indigo-600' },
  us: { canonical: 'United States', flag: '🇺🇸', region: 'North America', accent: 'from-blue-500 to-indigo-600' },
  'united states': { canonical: 'United States', flag: '🇺🇸', region: 'North America', accent: 'from-blue-500 to-indigo-600' },
  'united states of america': { canonical: 'United States', flag: '🇺🇸', region: 'North America', accent: 'from-blue-500 to-indigo-600' },
  canada: { canonical: 'Canada', flag: '🇨🇦', region: 'North America', accent: 'from-rose-500 to-red-600' },
  mexico: { canonical: 'Mexico', flag: '🇲🇽', region: 'North America', accent: 'from-emerald-500 to-green-600' },

  uae: { canonical: 'United Arab Emirates', flag: '🇦🇪', region: 'Middle East', accent: 'from-emerald-500 to-teal-600' },
  'u.a.e': { canonical: 'United Arab Emirates', flag: '🇦🇪', region: 'Middle East', accent: 'from-emerald-500 to-teal-600' },
  'united arab emirates': { canonical: 'United Arab Emirates', flag: '🇦🇪', region: 'Middle East', accent: 'from-emerald-500 to-teal-600' },
  dubai: { canonical: 'United Arab Emirates', flag: '🇦🇪', region: 'Middle East', accent: 'from-emerald-500 to-teal-600' },
  'saudi arabia': { canonical: 'Saudi Arabia', flag: '🇸🇦', region: 'Middle East', accent: 'from-green-500 to-emerald-700' },
  ksa: { canonical: 'Saudi Arabia', flag: '🇸🇦', region: 'Middle East', accent: 'from-green-500 to-emerald-700' },
  qatar: { canonical: 'Qatar', flag: '🇶🇦', region: 'Middle East', accent: 'from-purple-600 to-rose-600' },
  oman: { canonical: 'Oman', flag: '🇴🇲', region: 'Middle East', accent: 'from-red-500 to-emerald-600' },
  kuwait: { canonical: 'Kuwait', flag: '🇰🇼', region: 'Middle East', accent: 'from-teal-500 to-cyan-600' },
  bahrain: { canonical: 'Bahrain', flag: '🇧🇭', region: 'Middle East', accent: 'from-rose-500 to-red-600' },
  turkey: { canonical: 'Turkey', flag: '🇹🇷', region: 'Middle East', accent: 'from-red-500 to-rose-600' },

  uk: { canonical: 'United Kingdom', flag: '🇬🇧', region: 'Europe', accent: 'from-indigo-500 to-blue-700' },
  'u.k': { canonical: 'United Kingdom', flag: '🇬🇧', region: 'Europe', accent: 'from-indigo-500 to-blue-700' },
  'united kingdom': { canonical: 'United Kingdom', flag: '🇬🇧', region: 'Europe', accent: 'from-indigo-500 to-blue-700' },
  britain: { canonical: 'United Kingdom', flag: '🇬🇧', region: 'Europe', accent: 'from-indigo-500 to-blue-700' },
  england: { canonical: 'United Kingdom', flag: '🇬🇧', region: 'Europe', accent: 'from-indigo-500 to-blue-700' },
  germany: { canonical: 'Germany', flag: '🇩🇪', region: 'Europe', accent: 'from-amber-500 to-orange-600' },
  france: { canonical: 'France', flag: '🇫🇷', region: 'Europe', accent: 'from-blue-500 to-rose-500' },
  italy: { canonical: 'Italy', flag: '🇮🇹', region: 'Europe', accent: 'from-emerald-500 to-rose-500' },
  spain: { canonical: 'Spain', flag: '🇪🇸', region: 'Europe', accent: 'from-amber-500 to-red-600' },
  netherlands: { canonical: 'Netherlands', flag: '🇳🇱', region: 'Europe', accent: 'from-orange-500 to-blue-600' },
  holland: { canonical: 'Netherlands', flag: '🇳🇱', region: 'Europe', accent: 'from-orange-500 to-blue-600' },
  belgium: { canonical: 'Belgium', flag: '🇧🇪', region: 'Europe', accent: 'from-yellow-500 to-amber-600' },
  poland: { canonical: 'Poland', flag: '🇵🇱', region: 'Europe', accent: 'from-rose-500 to-pink-600' },
  switzerland: { canonical: 'Switzerland', flag: '🇨🇭', region: 'Europe', accent: 'from-red-500 to-rose-600' },

  india: { canonical: 'India', flag: '🇮🇳', region: 'Asia-Pacific', accent: 'from-orange-500 to-emerald-600' },
  singapore: { canonical: 'Singapore', flag: '🇸🇬', region: 'Asia-Pacific', accent: 'from-rose-500 to-red-600' },
  australia: { canonical: 'Australia', flag: '🇦🇺', region: 'Asia-Pacific', accent: 'from-sky-500 to-blue-700' },
  japan: { canonical: 'Japan', flag: '🇯🇵', region: 'Asia-Pacific', accent: 'from-rose-500 to-pink-600' },
  china: { canonical: 'China', flag: '🇨🇳', region: 'Asia-Pacific', accent: 'from-red-500 to-amber-600' },
  'south korea': { canonical: 'South Korea', flag: '🇰🇷', region: 'Asia-Pacific', accent: 'from-blue-500 to-rose-600' },
  korea: { canonical: 'South Korea', flag: '🇰🇷', region: 'Asia-Pacific', accent: 'from-blue-500 to-rose-600' },
  malaysia: { canonical: 'Malaysia', flag: '🇲🇾', region: 'Asia-Pacific', accent: 'from-blue-600 to-amber-500' },
  vietnam: { canonical: 'Vietnam', flag: '🇻🇳', region: 'Asia-Pacific', accent: 'from-red-500 to-yellow-500' },
  indonesia: { canonical: 'Indonesia', flag: '🇮🇩', region: 'Asia-Pacific', accent: 'from-red-500 to-rose-600' },
  thailand: { canonical: 'Thailand', flag: '🇹🇭', region: 'Asia-Pacific', accent: 'from-indigo-500 to-rose-500' },

  'south africa': { canonical: 'South Africa', flag: '🇿🇦', region: 'Africa', accent: 'from-emerald-500 to-amber-600' },
  kenya: { canonical: 'Kenya', flag: '🇰🇪', region: 'Africa', accent: 'from-green-600 to-red-600' },
  nigeria: { canonical: 'Nigeria', flag: '🇳🇬', region: 'Africa', accent: 'from-emerald-600 to-green-700' },
  egypt: { canonical: 'Egypt', flag: '🇪🇬', region: 'Africa', accent: 'from-amber-500 to-red-600' },

  brazil: { canonical: 'Brazil', flag: '🇧🇷', region: 'South America', accent: 'from-green-500 to-yellow-500' },
  chile: { canonical: 'Chile', flag: '🇨🇱', region: 'South America', accent: 'from-blue-600 to-red-500' },
  argentina: { canonical: 'Argentina', flag: '🇦🇷', region: 'South America', accent: 'from-sky-400 to-blue-600' },
};

const FALLBACK_ACCENTS = [
  'from-violet-500 to-purple-600',
  'from-cyan-500 to-blue-600',
  'from-teal-500 to-emerald-600',
  'from-amber-500 to-orange-600',
  'from-fuchsia-500 to-pink-600',
];

function toTitleCase(input: string): string {
  return input
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

export function resolveCountryMeta(rawCountry: string): CountryMeta {
  const cleaned = rawCountry.trim().replace(/\./g, '').toLowerCase();
  if (!cleaned) {
    return {
      canonical: 'Unspecified Country',
      flag: '🌐',
      region: 'Global',
      accent: 'from-slate-500 to-slate-700',
    };
  }
  const found = COUNTRY_LOOKUP[cleaned];
  if (found) return found;

  const hash = cleaned.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return {
    canonical: toTitleCase(rawCountry),
    flag: '🌍',
    region: 'Global',
    accent: FALLBACK_ACCENTS[hash % FALLBACK_ACCENTS.length],
  };
}

const COUNTRY_KEYS_BY_LENGTH = Object.keys(COUNTRY_LOOKUP).sort(
  (a, b) => b.length - a.length
);

export function detectCountryInText(text: string): string | null {
  const lower = text.toLowerCase();
  for (const key of COUNTRY_KEYS_BY_LENGTH) {
    // Avoid false-positives on 2-letter codes unless bounded cleanly
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    if (regex.test(lower)) {
      return COUNTRY_LOOKUP[key].canonical;
    }
  }
  return null;
}

export function segmentClientsByCountry(clients: ClientRecord[]): CountrySegment[] {
  const grouped = new Map<string, ClientRecord[]>();

  for (const client of clients) {
    const existing = grouped.get(client.country) ?? [];
    existing.push(client);
    grouped.set(client.country, existing);
  }

  const segments: CountrySegment[] = [];
  for (const [country, list] of grouped.entries()) {
    const meta = resolveCountryMeta(country);
    const companySet = new Set<string>();
    const categoryCounts = new Map<string, number>();
    let validEmailCount = 0;
    let invalidEmailCount = 0;

    for (const item of list) {
      if (item.companyName) companySet.add(item.companyName);
      if (item.emailValid) validEmailCount += 1;
      else invalidEmailCount += 1;
      if (item.category) {
        categoryCounts.set(item.category, (categoryCounts.get(item.category) ?? 0) + 1);
      }
    }

    const topCategories = Array.from(categoryCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([cat]) => cat);

    segments.push({
      country,
      flag: list[0]?.flag || meta.flag,
      region: list[0]?.region || meta.region,
      accentColor: meta.accent,
      clients: list,
      uniqueCompanies: Array.from(companySet).sort(),
      validEmailCount,
      invalidEmailCount,
      topCategories,
    });
  }

  return segments.sort((a, b) => b.clients.length - a.clients.length);
}

export function segmentClientsByCategory(clients: ClientRecord[]): CategorySegment[] {
  const grouped = new Map<string, ClientRecord[]>();

  for (const client of clients) {
    const rawCats = (client.category || 'General Trade')
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    const cats = rawCats.length > 0 ? rawCats : ['General Trade'];

    for (const cat of cats) {
      const list = grouped.get(cat) ?? [];
      list.push(client);
      grouped.set(cat, list);
    }
  }

  const segments: CategorySegment[] = [];
  for (const [category, list] of grouped.entries()) {
    const countrySet = new Set<string>();
    const companySet = new Set<string>();
    let validEmailCount = 0;
    let invalidEmailCount = 0;

    for (const item of list) {
      countrySet.add(item.country);
      if (item.companyName) companySet.add(item.companyName);
      if (item.emailValid) validEmailCount += 1;
      else invalidEmailCount += 1;
    }

    segments.push({
      category,
      clients: list,
      countries: Array.from(countrySet).sort(),
      uniqueCompanies: Array.from(companySet).sort(),
      validEmailCount,
      invalidEmailCount,
    });
  }

  return segments.sort((a, b) => b.clients.length - a.clients.length);
}
