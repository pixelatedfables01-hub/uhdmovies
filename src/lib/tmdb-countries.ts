export interface TmdbCountryEntry {
  code: string;
  name: string;
  displayName?: string;
}

export const POPULAR_TMDB_COUNTRIES: TmdbCountryEntry[] = [
  { code: 'US', name: 'USA' },
  { code: 'GB', name: 'UK' },
  { code: 'IN', name: 'India' },
  { code: 'KR', name: 'South Korea' },
  { code: 'JP', name: 'Japan' },
  { code: 'CN', name: 'China' },
  { code: 'HK', name: 'Hong Kong', displayName: 'China' },
  { code: 'TW', name: 'Taiwan', displayName: 'China' },
  { code: 'CA', name: 'Canada' },
  { code: 'AU', name: 'Australia' },
  { code: 'FR', name: 'France' },
  { code: 'DE', name: 'Germany' },
  { code: 'ES', name: 'Spain' },
  { code: 'IT', name: 'Italy' },
  { code: 'TH', name: 'Thailand' },
  { code: 'TR', name: 'Turkey' },
  { code: 'ID', name: 'Indonesia' },
  { code: 'PH', name: 'Philippines' },
  { code: 'BR', name: 'Brazil' },
  { code: 'MX', name: 'Mexico' },
  { code: 'RU', name: 'Russia' },
  { code: 'SE', name: 'Sweden' },
  { code: 'NL', name: 'Netherlands' },
  { code: 'LK', name: 'Sri Lanka' },
];

export const OTHER_TMDB_COUNTRIES: TmdbCountryEntry[] = [
  { code: 'AR', name: 'Argentina' },
  { code: 'AT', name: 'Austria' },
  { code: 'BD', name: 'Bangladesh' },
  { code: 'BE', name: 'Belgium' },
  { code: 'BG', name: 'Bulgaria' },
  { code: 'CH', name: 'Switzerland' },
  { code: 'CL', name: 'Chile' },
  { code: 'CO', name: 'Colombia' },
  { code: 'CZ', name: 'Czech Republic' },
  { code: 'DK', name: 'Denmark' },
  { code: 'EG', name: 'Egypt' },
  { code: 'FI', name: 'Finland' },
  { code: 'GR', name: 'Greece' },
  { code: 'HU', name: 'Hungary' },
  { code: 'IE', name: 'Ireland' },
  { code: 'IL', name: 'Israel' },
  { code: 'IR', name: 'Iran' },
  { code: 'MY', name: 'Malaysia' },
  { code: 'NG', name: 'Nigeria' },
  { code: 'NO', name: 'Norway' },
  { code: 'NZ', name: 'New Zealand' },
  { code: 'PK', name: 'Pakistan' },
  { code: 'PL', name: 'Poland' },
  { code: 'PT', name: 'Portugal' },
  { code: 'RO', name: 'Romania' },
  { code: 'SA', name: 'Saudi Arabia' },
  { code: 'SG', name: 'Singapore' },
  { code: 'UA', name: 'Ukraine' },
  { code: 'AE', name: 'United Arab Emirates' },
  { code: 'VN', name: 'Vietnam' },
  { code: 'ZA', name: 'South Africa' },
].sort((a, b) => a.name.localeCompare(b.name));

export const ALL_TMDB_COUNTRIES: TmdbCountryEntry[] = [
  ...POPULAR_TMDB_COUNTRIES,
  ...OTHER_TMDB_COUNTRIES,
];

const COUNTRY_CODE_MAP: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const entry of ALL_TMDB_COUNTRIES) {
    map[entry.code] = entry.displayName || entry.name;
  }
  return map;
})();

export const POPULAR_COUNTRY_NAMES: string[] = Array.from(
  new Set(POPULAR_TMDB_COUNTRIES.map((c) => c.displayName || c.name))
);

export const OTHER_COUNTRY_NAMES: string[] = Array.from(
  new Set(OTHER_TMDB_COUNTRIES.map((c) => c.displayName || c.name))
)
  .filter((name) => !POPULAR_COUNTRY_NAMES.includes(name))
  .sort((a, b) => a.localeCompare(b));

export function resolveTmdbCountryName(rawCode?: string | null): string {
  const clean = String(rawCode || '').trim().toUpperCase();
  if (!clean) return '';
  return COUNTRY_CODE_MAP[clean] || 'Other';
}
