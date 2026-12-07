// Builds the country table (schema/tables/countries.json) and its readable view
// (schema/tables/COUNTRIES.md) from two public files:
//
//   npm run build:countries -- <Pew report as text> <UN M49 page>
//
// 1. Pew Research Center, "How the Global Religious Landscape Changed From 2010 to 2020" (June
//    2025), https://www.pewresearch.org/wp-content/uploads/sites/20/2025/06/PR_2025.06.09_global-religious-change_report.pdf,
//    turned to text with `pdftotext -layout` (poppler). Only Appendix B, the religious
//    composition table, is read.
// 2. The UN Statistics Division's standard country or area codes (M49),
//    https://unstats.un.org/unsd/methodology/m49/overview/, saved as HTML. Pew's appendix gives
//    only regional totals, not which countries each region holds, so regions are the UN's
//    (DECISIONS.md, "Decided before writing the registration").
//
// The table is built once, before the freeze, and frozen with the codebook. Every Pew place must
// map to an ISO 3166-1 code and every code to a UN region, or the build stops.

import { readFileSync, writeFileSync } from 'node:fs';
import {
  COUNTRY_TABLE_SOURCES, CountryTable, RELIGION_COLUMNS, largestReligion, type CountryRow, type ReligionColumn, type Share,
} from '../schema/tables/countries.ts';

const [pewPath, m49Path] = process.argv.slice(2);
if (!pewPath || !m49Path) {
  console.error('usage: npm run build:countries -- <Pew report as text> <UN M49 page>');
  process.exit(1);
}

// ─── Pew's Appendix B ───────────────────────────────────────────────────────────────────

interface PewRow { place: string; year: 2010 | 2020; population: number; shares: Record<ReligionColumn, Share> }

/** Pew's columns, in the appendix's order. */
const PEW_COLUMNS = ['christian', 'muslim', 'unaffiliated', 'buddhist', 'hindu', 'jewish', 'other'] as const;
const DATA = /^(.*?)\s+(2010|2020)\s+([\d,]+)((?:\s+(?:<0\.1|\d+(?:\.\d+)?)%?){7})\s*$/;

const share = (cell: string): Share => (cell === '<0.1' ? '<0.1' : Number(cell.replace(/%$/, '')));

function readAppendixB(text: string): PewRow[] {
  // The last match: the first is the report's table of contents.
  const all = text.split('\n');
  const start = all.map((l) => l.trim()).lastIndexOf('Appendix B: Religious composition table');
  if (start < 0) throw new Error('Appendix B heading not found');
  const lines = all.slice(start + 1);
  // Blocks are separated by blank lines. A block holds one or two data rows; a place name too
  // long for its column wraps onto lines above and below its row, the same way for both years.
  const rows: PewRow[] = [];
  let block: string[] = [];
  const flush = () => {
    const at = block.flatMap((l, i) => (DATA.test(l) ? [i] : []));
    if (at.length > 0) {
      const above = at[0];
      at.forEach((i, k) => {
        const from = k === 0 ? 0 : i - above;
        const to = k === at.length - 1 ? block.length : at[k + 1] - above;
        const m = DATA.exec(block[i])!;
        const name = [...block.slice(from, i), m[1], ...block.slice(i + 1, to)].map((s) => s.trim()).filter(Boolean)
          .join(' ').replace(/- /g, '-');
        const cells = m[4].trim().split(/\s+/);
        rows.push({
          place: name,
          year: Number(m[2]) as 2010 | 2020,
          population: Number(m[3].replace(/,/g, '')),
          shares: Object.fromEntries(PEW_COLUMNS.map((c, j) => [c, share(cells[j].replace(/%$/, ''))])) as Record<ReligionColumn, Share>,
        });
      });
    }
    block = [];
  };
  for (const line of lines) {
    if (line.trim() === '') flush();
    else block.push(line);
  }
  flush();
  return rows;
}

// ─── The UN's regions ───────────────────────────────────────────────────────────────────

interface M49Row { code: string; name: string; region: string; subregion: string }

function readM49(html: string): M49Row[] {
  const start = html.indexOf('id = "downloadTableEN"');
  const end = html.indexOf('id = "downloadTableZH"');
  if (start < 0 || end < 0) throw new Error('M49 English table not found');
  const unescape = (s: string) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim();
  const rows = [...html.slice(start, end).matchAll(/<tr[^>]*>(.*?)<\/tr>/gs)].map((r) => [...r[1].matchAll(/<td[^>]*>(.*?)<\/td>/gs)].map((c) => unescape(c[1])));
  const header = rows[0];
  const col = (name: string) => {
    const i = header.indexOf(name);
    if (i < 0) throw new Error(`M49 column not found: ${name}`);
    return i;
  };
  const [code, name, region, subregion] = [col('ISO-alpha2 Code'), col('Country or Area'), col('Region Name'), col('Sub-region Name')];
  return rows.slice(1).filter((r) => r[code]).map((r) => ({ code: r[code], name: r[name], region: r[region], subregion: r[subregion] }));
}

// ─── Matching Pew's places to codes ─────────────────────────────────────────────────────

const REGION_TOTALS = new Set(['World', 'Asia-Pacific', 'Europe', 'Latin America-Caribbean', 'Middle East-North Africa', 'North America', 'Sub-Saharan Africa']);

/** Pew's names that differ from the UN's. The Channel Islands are one row in Pew and two codes. */
const PEW_TO_CODES: Readonly<Record<string, readonly string[]>> = {
  'Bosnia-Herzegovina': ['BA'], 'Bolivia': ['BO'], 'Brunei': ['BN'], 'Cape Verde': ['CV'], 'Channel Islands': ['GG', 'JE'],
  'Curacao': ['CW'], 'Czech Republic': ['CZ'], 'D.R. Congo': ['CD'], 'Federated States of Micronesia': ['FM'], 'Iran': ['IR'],
  'Ivory Coast': ['CI'], 'Kosovo': ['XK'], 'Laos': ['LA'], 'Macao': ['MO'], 'Moldova': ['MD'], 'Netherlands': ['NL'],
  'North Korea': ['KP'], 'Palestinian territories': ['PS'], 'Republic of the Congo': ['CG'], 'Reunion': ['RE'], 'Russia': ['RU'],
  'South Korea': ['KR'], 'St. Lucia': ['LC'], 'St. Vincent and the Grenadines': ['VC'], 'Syria': ['SY'], 'Taiwan': ['TW'],
  'Tanzania': ['TZ'], 'Turkey': ['TR'], 'U.S. Virgin Islands': ['VI'], 'United Kingdom': ['GB'], 'United States': ['US'],
  'Venezuela': ['VE'], 'Vietnam': ['VN'], 'Hong Kong': ['HK'],
};

/** Places the UN's list leaves out, placed by geography. */
const NOT_IN_M49: Readonly<Record<string, { region: string; subregion: string }>> = {
  TW: { region: 'Asia', subregion: 'Eastern Asia' },
  XK: { region: 'Europe', subregion: 'Southern Europe' },
};

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();

const pewText = readFileSync(pewPath, 'utf8');
const m49Html = readFileSync(m49Path, 'utf8');
const pew = readAppendixB(pewText);
const m49 = readM49(m49Html);
const m49ByCode = new Map(m49.map((r) => [r.code, r]));
const m49ByName = new Map(m49.map((r) => [fold(r.name), r]));

const places = [...new Set(pew.map((r) => r.place))].filter((p) => !REGION_TOTALS.has(p));
const missingTotals = [...REGION_TOTALS].filter((p) => !pew.some((r) => r.place === p));
if (missingTotals.length > 0) throw new Error(`regional totals not read: ${missingTotals.join(', ')}`);

const rows: CountryRow[] = [];
const problems: string[] = [];
for (const place of places) {
  const y2010 = pew.find((r) => r.place === place && r.year === 2010);
  const y2020 = pew.find((r) => r.place === place && r.year === 2020);
  if (!y2010 || !y2020 || pew.filter((r) => r.place === place).length !== 2) {
    problems.push(`${place}: not exactly one row for each year`);
    continue;
  }
  const codes = PEW_TO_CODES[place] ?? (m49ByName.get(fold(place)) ? [m49ByName.get(fold(place))!.code] : null);
  if (!codes) {
    problems.push(`${place}: no ISO code`);
    continue;
  }
  for (const code of codes) {
    const un = m49ByCode.get(code) ?? NOT_IN_M49[code];
    if (!un) {
      problems.push(`${place} (${code}): no UN region`);
      continue;
    }
    rows.push({
      code,
      pewPlace: place,
      unRegion: un.region,
      unSubregion: un.subregion,
      shares2010: y2010.shares,
      shares2020: y2020.shares,
      largest2010: largestReligion(y2010.shares),
      largest2020: largestReligion(y2020.shares),
    });
  }
}
if (problems.length > 0) throw new Error(`the build stopped:\n${problems.join('\n')}`);

rows.sort((a, b) => a.code.localeCompare(b.code));
const table = CountryTable.parse({ sources: COUNTRY_TABLE_SOURCES, rows });
writeFileSync(new URL('../schema/tables/countries.json', import.meta.url), JSON.stringify(table, null, 1) + '\n');

// ─── The readable view ──────────────────────────────────────────────────────────────────

const fmt = (s: Share) => (s === '<0.1' ? '<0.1' : s.toFixed(1));
const LABEL: Record<ReligionColumn, string> = {
  christian: 'Christian', muslim: 'Muslim', unaffiliated: 'unaffiliated', buddhist: 'Buddhist', hindu: 'Hindu', jewish: 'Jewish', other: 'other religions',
};
const side = (r: CountryRow) => (r.largest2010 === 'christian' ? 'Christian' : 'not Christian');
const md = [
  '# Country table',
  '',
  `Generated by \`tools/build-country-table.ts\` from Pew Research Center, *How the Global Religious Landscape Changed From 2010 to 2020* (June 2025), Appendix B, and the UN's M49 regions. Don't edit by hand. ${rows.length} codes from ${places.length} places.`,
  '',
  "A country's side is its largest religion in 2010 with the unaffiliated set aside: Christian or not (DECISIONS.md). Shares are percentages of the population.",
  '',
  '| Code | Pew place | Side | Largest religion, 2010 (share) | Christian, 2010 | Largest religion, 2020 | UN region | UN sub-region |',
  '| --- | --- | --- | --- | --- | --- | --- | --- |',
  ...rows.map((r) => `| ${r.code} | ${r.pewPlace} | ${side(r)} | ${LABEL[r.largest2010]} (${fmt(r.shares2010[r.largest2010])}) | ${fmt(r.shares2010.christian)} | ${LABEL[r.largest2020]} | ${r.unRegion} | ${r.unSubregion} |`),
  '',
];
writeFileSync(new URL('../schema/tables/COUNTRIES.md', import.meta.url), md.join('\n'));
console.log(`wrote ${rows.length} codes from ${places.length} places; religion columns ${RELIGION_COLUMNS.length}`);
