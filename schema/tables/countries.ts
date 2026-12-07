// The country table: each country's religious composition in 2010 and 2020, from Pew Research
// Center's Appendix B, and its UN region. Generated into countries.json by
// tools/build-country-table.ts; frozen with the codebook. Used only to sort countries for the
// cross table of primary question 2 and to describe regions (DECISIONS.md, "Decided before
// writing the registration").
import { readFileSync } from 'node:fs';
import { z } from 'zod';

/** Pew's columns. "Other religions" includes folk religions, Sikhs, Baha'is, and others. */
export const RELIGION_COLUMNS = ['christian', 'muslim', 'unaffiliated', 'buddhist', 'hindu', 'jewish', 'other'] as const;
export const ReligionColumn = z.enum(RELIGION_COLUMNS);
export type ReligionColumn = z.infer<typeof ReligionColumn>;
/** The unaffiliated are set aside when finding a country's largest religion. */
export const AffiliatedColumn = ReligionColumn.exclude(['unaffiliated']);
export type AffiliatedColumn = z.infer<typeof AffiliatedColumn>;

/** A percentage as Pew prints it; '<0.1' is kept as printed. */
export const Share = z.union([z.number().min(0).max(100), z.literal('<0.1')]);
export type Share = z.infer<typeof Share>;
const Shares = z.strictObject(Object.fromEntries(RELIGION_COLUMNS.map((c) => [c, Share])) as Record<ReligionColumn, typeof Share>);

/** The largest religion with the unaffiliated set aside. A tie for first throws: no rule picks. */
export function largestReligion(shares: Record<ReligionColumn, Share>): AffiliatedColumn {
  const value = (s: Share) => (s === '<0.1' ? 0 : s);
  const ranked = AffiliatedColumn.options.map((c) => [c, value(shares[c])] as const).sort((a, b) => b[1] - a[1]);
  if (ranked[0][1] === ranked[1][1]) throw new Error(`tie for largest religion: ${ranked[0][0]}, ${ranked[1][0]}`);
  return ranked[0][0];
}

export const CountryRow = z.strictObject({
  /** ISO 3166-1 alpha-2, as the resolvers give it; XK for Kosovo. */
  code: z.string().regex(/^[A-Z]{2}$/),
  /** The place as Pew names it. Two codes can share one place (the Channel Islands). */
  pewPlace: z.string().min(1),
  unRegion: z.string().min(1),
  unSubregion: z.string().min(1),
  shares2010: Shares,
  shares2020: Shares,
  largest2010: AffiliatedColumn,
  largest2020: AffiliatedColumn,
}).refine((r) => r.largest2010 === largestReligion(r.shares2010) && r.largest2020 === largestReligion(r.shares2020), {
  message: 'largest religion must follow from the shares',
});
export type CountryRow = z.infer<typeof CountryRow>;

export const COUNTRY_TABLE_SOURCES = {
  pew: {
    citation: 'Pew Research Center, How the Global Religious Landscape Changed From 2010 to 2020 (June 2025), Appendix B',
    url: 'https://www.pewresearch.org/wp-content/uploads/sites/20/2025/06/PR_2025.06.09_global-religious-change_report.pdf',
    pdfSha256: '4fbeebe0298798077792b370f9976b593f84baef144c5e94bdc54f6e9acc4b7e',
    textTool: 'pdftotext -layout (poppler 24.02.0)',
  },
  regions: {
    citation: 'UN Statistics Division, Standard country or area codes for statistical use (M49)',
    url: 'https://unstats.un.org/unsd/methodology/m49/overview/',
    retrieved: '2026-12-07',
  },
} as const;

export const CountryTable = z.strictObject({
  sources: z.strictObject({
    pew: z.strictObject({ citation: z.string(), url: z.string(), pdfSha256: z.string().regex(/^[0-9a-f]{64}$/), textTool: z.string() }),
    regions: z.strictObject({ citation: z.string(), url: z.string(), retrieved: z.string() }),
  }),
  rows: z.array(CountryRow).refine((rows) => new Set(rows.map((r) => r.code)).size === rows.length, { message: 'one row per code' }),
});
export type CountryTable = z.infer<typeof CountryTable>;

/** The generated table, validated on load. */
export const COUNTRY_TABLE: CountryTable = CountryTable.parse(JSON.parse(readFileSync(new URL('./countries.json', import.meta.url), 'utf8')));
const byCode = new Map(COUNTRY_TABLE.rows.map((r) => [r.code, r]));

export const countryRow = (code: string): CountryRow | null => byCode.get(code) ?? null;

/** The side of the cross table a country falls on, by its 2010 figures; null when Pew's table
 *  doesn't list the country. */
export function countrySide(code: string): 'christian' | 'not_christian' | null {
  const row = byCode.get(code);
  return row ? (row.largest2010 === 'christian' ? 'christian' : 'not_christian') : null;
}
