// The country table: each country's religious composition in 2010 and 2020, from Pew Research
// Center's Appendix B, and its UN region; then the places that appendix doesn't list, each given
// a side from a written source (Pew's 2012 report, a census, or the country it belongs to); and
// the uninhabited places left out. Generated into countries.json by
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

/** A place Pew's 2025 appendix doesn't list, with its side settled before any coding
 *  (December 7, 2026): Pew's 2012 figures for 2010 where that report lists it (folk and other
 *  religions together, as the 2025 report counts them); otherwise the latest census; otherwise
 *  the side of the country it belongs to. */
export const SupplementRow = z.strictObject({
  code: z.string().regex(/^[A-Z]{2}$/),
  /** The place as the UN names it. */
  place: z.string().min(1),
  unRegion: z.string().min(1),
  unSubregion: z.string().min(1),
  source: z.enum(['pew_2012', 'census', 'belongs_to']),
  largest: AffiliatedColumn,
  /** Pew 2012's figures, in the 2025 columns; null for the other sources. */
  shares2010: Shares.nullable(),
  /** How the side was found, in our words. */
  basis: z.string().min(1),
}).refine((r) => (r.source === 'pew_2012') === (r.shares2010 !== null) && (r.shares2010 === null || r.largest === largestReligion(r.shares2010)), {
  message: "Pew 2012 rows carry shares, and the largest religion follows from them",
});
export type SupplementRow = z.infer<typeof SupplementRow>;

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
  pew2012: {
    citation: 'Pew Research Center, The Global Religious Landscape (December 2012), Table: Religious Composition by Country',
    url: 'https://assets.pewresearch.org/wp-content/uploads/sites/11/2014/01/global-religion-full.pdf',
    pdfSha256: 'b13a522ce127454ea0f465b449f529aa14f47dec94e8990e9e65e085a8ebc47a',
    textTool: 'pdftotext -layout (poppler 24.02.0)',
  },
  census: {
    citation: 'Australian Bureau of Statistics, 2021 Census QuickStats, religious affiliation',
    url: 'https://www.abs.gov.au/census/find-census-data/quickstats/2021/',
    retrieved: '2026-12-07',
  },
} as const;

export const CountryTable = z.strictObject({
  sources: z.strictObject({
    pew: z.strictObject({ citation: z.string(), url: z.string(), pdfSha256: z.string().regex(/^[0-9a-f]{64}$/), textTool: z.string() }),
    regions: z.strictObject({ citation: z.string(), url: z.string(), retrieved: z.string() }),
    pew2012: z.strictObject({ citation: z.string(), url: z.string(), pdfSha256: z.string().regex(/^[0-9a-f]{64}$/), textTool: z.string() }),
    census: z.strictObject({ citation: z.string(), url: z.string(), retrieved: z.string() }),
  }),
  rows: z.array(CountryRow),
  supplements: z.array(SupplementRow),
  /** Places the UN lists with no permanent population: no one is from them, so they have no side. */
  uninhabited: z.array(z.strictObject({ code: z.string().regex(/^[A-Z]{2}$/), place: z.string().min(1) })),
}).refine((t) => {
  const codes = [...t.rows, ...t.supplements, ...t.uninhabited].map((r) => r.code);
  return new Set(codes).size === codes.length;
}, { message: 'each code appears once across the rows, supplements, and uninhabited places' });
export type CountryTable = z.infer<typeof CountryTable>;

let loaded: { table: CountryTable; byCode: Map<string, CountryRow>; supplementByCode: Map<string, SupplementRow> } | null = null;
/** The generated table, read and validated on first use (so the build can import this module
 *  before the file exists). */
function load() {
  if (!loaded) {
    const table = CountryTable.parse(JSON.parse(readFileSync(new URL('./countries.json', import.meta.url), 'utf8')));
    loaded = { table, byCode: new Map(table.rows.map((r) => [r.code, r])), supplementByCode: new Map(table.supplements.map((r) => [r.code, r])) };
  }
  return loaded;
}

export const countryTable = (): CountryTable => load().table;
export const countryRow = (code: string): CountryRow | null => load().byCode.get(code) ?? null;
export const supplementRow = (code: string): SupplementRow | null => load().supplementByCode.get(code) ?? null;

/** The side of the cross table a country falls on: by Pew's 2010 figures, or for a place Pew's
 *  2025 table doesn't list, by its supplement row. Null for an uninhabited place or a code the
 *  UN doesn't list. */
export function countrySide(code: string): 'christian' | 'not_christian' | null {
  const largest = countryRow(code)?.largest2010 ?? supplementRow(code)?.largest ?? null;
  return largest === null ? null : largest === 'christian' ? 'christian' : 'not_christian';
}
