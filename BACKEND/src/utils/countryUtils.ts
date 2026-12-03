interface CountryMeta {
  canonical: string;
  flag: string;
  region: string;
}

const COUNTRY_LOOKUP: Record<string, CountryMeta> = {
  usa: { canonical: 'United States', flag: '🇺🇸', region: 'North America' },
  us: { canonical: 'United States', flag: '🇺🇸', region: 'North America' },
  'united states': { canonical: 'United States', flag: '🇺🇸', region: 'North America' },
  'united states of america': { canonical: 'United States', flag: '🇺🇸', region: 'North America' },
  canada: { canonical: 'Canada', flag: '🇨🇦', region: 'North America' },
  mexico: { canonical: 'Mexico', flag: '🇲🇽', region: 'North America' },

  uae: { canonical: 'United Arab Emirates', flag: '🇦🇪', region: 'Middle East' },
  'u.a.e': { canonical: 'United Arab Emirates', flag: '🇦🇪', region: 'Middle East' },
  'united arab emirates': { canonical: 'United Arab Emirates', flag: '🇦🇪', region: 'Middle East' },
  dubai: { canonical: 'United Arab Emirates', flag: '🇦🇪', region: 'Middle East' },
  'saudi arabia': { canonical: 'Saudi Arabia', flag: '🇸🇦', region: 'Middle East' },
  ksa: { canonical: 'Saudi Arabia', flag: '🇸🇦', region: 'Middle East' },
  qatar: { canonical: 'Qatar', flag: '🇶🇦', region: 'Middle East' },
  oman: { canonical: 'Oman', flag: '🇴🇲', region: 'Middle East' },
  kuwait: { canonical: 'Kuwait', flag: '🇰🇼', region: 'Middle East' },
  bahrain: { canonical: 'Bahrain', flag: '🇧🇭', region: 'Middle East' },
  turkey: { canonical: 'Turkey', flag: '🇹🇷', region: 'Middle East' },

  uk: { canonical: 'United Kingdom', flag: '🇬🇧', region: 'Europe' },
  'u.k': { canonical: 'United Kingdom', flag: '🇬🇧', region: 'Europe' },
  'united kingdom': { canonical: 'United Kingdom', flag: '🇬🇧', region: 'Europe' },
  britain: { canonical: 'United Kingdom', flag: '🇬🇧', region: 'Europe' },
  england: { canonical: 'United Kingdom', flag: '🇬🇧', region: 'Europe' },
  germany: { canonical: 'Germany', flag: '🇩🇪', region: 'Europe' },
  france: { canonical: 'France', flag: '🇫🇷', region: 'Europe' },
  italy: { canonical: 'Italy', flag: '🇮🇹', region: 'Europe' },
  spain: { canonical: 'Spain', flag: '🇪🇸', region: 'Europe' },
  netherlands: { canonical: 'Netherlands', flag: '🇳🇱', region: 'Europe' },
  holland: { canonical: 'Netherlands', flag: '🇳🇱', region: 'Europe' },
  belgium: { canonical: 'Belgium', flag: '🇧🇪', region: 'Europe' },
  poland: { canonical: 'Poland', flag: '🇵🇱', region: 'Europe' },
  switzerland: { canonical: 'Switzerland', flag: '🇨🇭', region: 'Europe' },

  india: { canonical: 'India', flag: '🇮🇳', region: 'Asia-Pacific' },
  singapore: { canonical: 'Singapore', flag: '🇸🇬', region: 'Asia-Pacific' },
  australia: { canonical: 'Australia', flag: '🇦🇺', region: 'Asia-Pacific' },
  japan: { canonical: 'Japan', flag: '🇯🇵', region: 'Asia-Pacific' },
  china: { canonical: 'China', flag: '🇨🇳', region: 'Asia-Pacific' },
  'south korea': { canonical: 'South Korea', flag: '🇰🇷', region: 'Asia-Pacific' },
  korea: { canonical: 'South Korea', flag: '🇰🇷', region: 'Asia-Pacific' },
  malaysia: { canonical: 'Malaysia', flag: '🇲🇾', region: 'Asia-Pacific' },
  vietnam: { canonical: 'Vietnam', flag: '🇻🇳', region: 'Asia-Pacific' },
  indonesia: { canonical: 'Indonesia', flag: '🇮🇩', region: 'Asia-Pacific' },
  thailand: { canonical: 'Thailand', flag: '🇹🇭', region: 'Asia-Pacific' },

  'south africa': { canonical: 'South Africa', flag: '🇿🇦', region: 'Africa' },
  kenya: { canonical: 'Kenya', flag: '🇰🇪', region: 'Africa' },
  nigeria: { canonical: 'Nigeria', flag: '🇳🇬', region: 'Africa' },
  egypt: { canonical: 'Egypt', flag: '🇪🇬', region: 'Africa' },

  brazil: { canonical: 'Brazil', flag: '🇧🇷', region: 'South America' },
  chile: { canonical: 'Chile', flag: '🇨🇱', region: 'South America' },
  argentina: { canonical: 'Argentina', flag: '🇦🇷', region: 'South America' },
};

function toTitleCase(input: string): string {
  return input
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

export function resolveCountryMeta(rawCountry: string): CountryMeta {
  const cleaned = rawCountry.trim().replace(/\./g, '').toLowerCase();
  if (!cleaned) {
    return { canonical: 'Unspecified Country', flag: '🌐', region: 'Global' };
  }
  return (
    COUNTRY_LOOKUP[cleaned] ?? {
      canonical: toTitleCase(rawCountry),
      flag: '🌍',
      region: 'Global',
    }
  );
}
