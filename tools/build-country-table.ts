// Builds the country table (schema/tables/countries.json) and its readable view
// (schema/tables/COUNTRIES.md) from three public files:
//
//   npm run build:countries -- <Pew 2025 report as text> <UN M49 page> <Pew 2012 report as text>
//
// 1. Pew Research Center, "How the Global Religious Landscape Changed From 2010 to 2020" (June
//    2025), https://www.pewresearch.org/wp-content/uploads/sites/20/2025/06/PR_2025.06.09_global-religious-change_report.pdf,
//    turned to text with `pdftotext -layout` (poppler). Only Appendix B, the religious
//    composition table, is read.
// 2. The UN Statistics Division's standard country or area codes (M49),
//    https://unstats.un.org/unsd/methodology/m49/overview/, saved as HTML. Pew's appendix gives
//    only regional totals, not which countries each region holds, so regions are the UN's
//    (DECISIONS.md, "Decided before writing the registration").
// 3. Pew Research Center, "The Global Religious Landscape" (December 2012),
//    https://assets.pewresearch.org/wp-content/uploads/sites/11/2014/01/global-religion-full.pdf,
//    as text: its table of religious composition by country gives 2010 figures for places the
//    2025 appendix doesn't list. Places it doesn't list either take their side from a census or
//    from the country they belong to (SIDES_FROM_ELSEWHERE, below).
//
// The table is built once, before the freeze, and frozen with the codebook. Every Pew place must
// map to an ISO 3166-1 code and every code to a UN region, and every place the UN lists must end
// up with a side or be listed as uninhabited, or the build stops.

import { readFileSync, writeFileSync } from 'node:fs';
import {
  COUNTRY_TABLE_SOURCES, CountryTable, RELIGION_COLUMNS, largestReligion, type AffiliatedColumn, type CountryRow, type ReligionColumn,
  type Share, type SupplementRow,
} from '../schema/tables/countries.ts';

const [pewPath, m49Path, pew2012Path] = process.argv.slice(2);
if (!pewPath || !m49Path || !pew2012Path) {
  console.error('usage: npm run build:countries -- <Pew 2025 report as text> <UN M49 page> <Pew 2012 report as text>');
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
  const unescape = (s: string) => s.replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&').replace(/&quot;/g, '"').trim();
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

// ─── Places the 2025 appendix doesn't list ──────────────────────────────────────────────

/** Pew 2012's table: population, then Christian, Muslim, unaffiliated, Hindu, Buddhist, folk
 *  religion, other religion, Jewish. */
const CELL = String.raw`(<\s?0\.1|\d+(?:\.\d+)?)\s?%?`;
const ROW_2012 = new RegExp(String.raw`^(\S.*?)\s{2,}(?:<\s?)?[\d,]+\s+` + Array(8).fill(CELL).join(String.raw`\s+`) + String.raw`\s*$`);

function readPew2012(text: string): Map<string, Record<ReligionColumn, Share>> {
  const all = text.split('\n');
  const start = all.map((l) => l.trim()).lastIndexOf('Table: Religious Composition by Country');
  if (start < 0) throw new Error('Pew 2012 table not found');
  const out = new Map<string, Record<ReligionColumn, Share>>();
  const cell = (c: string): number | '<0.1' => (c.replace(/\s/g, '') === '<0.1' ? '<0.1' : Number(c));
  const add = (a: number | '<0.1', b: number | '<0.1'): Share => (a === '<0.1' && b === '<0.1' ? '<0.1' : (a === '<0.1' ? 0 : a) + (b === '<0.1' ? 0 : b));
  for (const line of all.slice(start, start + 500)) {
    const m = ROW_2012.exec(line);
    if (!m) continue;
    const [christian, muslim, unaffiliated, hindu, buddhist, folk, other, jewish] = m.slice(2, 10).map(cell);
    out.set(m[1].trim(), { christian, muslim, unaffiliated, buddhist, hindu, jewish, other: add(folk, other) });
  }
  return out;
}

/** Pew 2012's names for the places the 2025 appendix lacks. Bonaire and Sint Maarten were part
 *  of the Netherlands Antilles until October 2010, so they take its figures. */
const PEW_2012_NAMES: Readonly<Record<string, string>> = {
  AS: 'American Samoa', AD: 'Andorra', AI: 'Anguilla', AG: 'Antigua and Barbuda', BM: 'Bermuda', VG: 'British Virgin Islands',
  KY: 'Cayman Islands', CK: 'Cook Islands', DM: 'Dominica', FO: 'Faeroe Islands', FK: 'Falkland Is. (Malvinas)', GI: 'Gibraltar',
  GL: 'Greenland', IM: 'Isle of Man', LI: 'Liechtenstein', MH: 'Marshall Islands', MC: 'Monaco', MS: 'Montserrat', NR: 'Nauru',
  NU: 'Niue', MP: 'Northern Mariana Is.', PW: 'Palau', SM: 'San Marino', SH: 'St. Helena', KN: 'St. Kitts and Nevis',
  PM: 'St. Pierre and Miquelon', TK: 'Tokelau', TC: 'Turks and Caicos Islands', TV: 'Tuvalu', WF: 'Wallis and Futuna',
  BQ: 'Netherlands Antilles', SX: 'Netherlands Antilles',
};

/** Places neither Pew table lists: the latest census where one gives religion, otherwise the
 *  side of the country they belong to. The CIA World Factbook, the planned fallback, was
 *  retired before the table was built. */
const SIDES_FROM_ELSEWHERE: Readonly<Record<string, { source: 'census' | 'belongs_to'; largest: AffiliatedColumn | { belongsTo: string }; basis: string }>> = {
  CX: { source: 'census', largest: 'muslim', basis: 'Australian Census 2021: Islam the largest broad religious group, 30.1% of those who answered' },
  CC: { source: 'census', largest: 'muslim', basis: 'Australian Census 2021: Islam the largest broad religious group, 77.6% of those who answered' },
  NF: { source: 'census', largest: 'christian', basis: 'Australian Census 2021: Christianity the largest broad religious group, 56.0% of those who answered' },
  AX: { source: 'belongs_to', largest: { belongsTo: 'FI' }, basis: 'Part of Finland; no source found with religion figures' },
  SJ: { source: 'belongs_to', largest: { belongsTo: 'NO' }, basis: 'Part of Norway; no source found with religion figures' },
  PN: { source: 'belongs_to', largest: { belongsTo: 'GB' }, basis: 'A British territory; no source found with religion figures' },
  BL: { source: 'belongs_to', largest: { belongsTo: 'FR' }, basis: 'A French territory; France collects no religion figures' },
  MF: { source: 'belongs_to', largest: { belongsTo: 'FR' }, basis: 'A French territory; France collects no religion figures' },
  VA: { source: 'belongs_to', largest: 'christian', basis: 'The seat of the Catholic Church; its residents are clergy, religious, and guards' },
};

/** Places the UN lists that have no permanent population. */
const UNINHABITED = new Set(['AQ', 'BV', 'GS', 'HM', 'IO', 'TF', 'UM']);

const pew2012 = readPew2012(readFileSync(pew2012Path, 'utf8'));
const inTable = new Set(rows.map((r) => r.code));
const supplements: SupplementRow[] = [];
const uninhabited: { code: string; place: string }[] = [];
for (const un of m49.filter((r) => !inTable.has(r.code)).sort((a, b) => a.code.localeCompare(b.code))) {
  const region = { unRegion: un.region, unSubregion: un.subregion };
  if (UNINHABITED.has(un.code)) {
    uninhabited.push({ code: un.code, place: un.name });
    continue;
  }
  const name2012 = PEW_2012_NAMES[un.code];
  if (name2012) {
    const shares = pew2012.get(name2012);
    if (!shares) {
      problems.push(`${un.code}: ${name2012} not read from Pew 2012`);
      continue;
    }
    supplements.push({
      code: un.code, place: un.name, ...region, source: 'pew_2012', largest: largestReligion(shares), shares2010: shares,
      basis: name2012 === 'Netherlands Antilles' ? 'Pew 2012, 2010 figures for the Netherlands Antilles, which it belonged to until October 2010' : 'Pew 2012, 2010 figures',
    });
    continue;
  }
  const other = SIDES_FROM_ELSEWHERE[un.code];
  if (!other) {
    problems.push(`${un.code} ${un.name}: no side and not listed as uninhabited`);
    continue;
  }
  const largest = typeof other.largest === 'string' ? other.largest : rows.find((r) => r.code === (other.largest as { belongsTo: string }).belongsTo)?.largest2010;
  if (!largest) {
    problems.push(`${un.code}: the country it belongs to isn't in the table`);
    continue;
  }
  supplements.push({ code: un.code, place: un.name, ...region, source: other.source, largest, shares2010: null, basis: other.basis });
}
const unused = [...Object.keys(PEW_2012_NAMES), ...Object.keys(SIDES_FROM_ELSEWHERE), ...UNINHABITED].filter(
  (code) => !supplements.some((r) => r.code === code) && !uninhabited.some((r) => r.code === code),
);
if (unused.length > 0) problems.push(`listed but not needed: ${unused.join(', ')}`);
if (problems.length > 0) throw new Error(`the build stopped:\n${problems.join('\n')}`);

const table = CountryTable.parse({ sources: COUNTRY_TABLE_SOURCES, rows, supplements, uninhabited });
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
  `Generated by \`tools/build-country-table.ts\` from Pew Research Center, *How the Global Religious Landscape Changed From 2010 to 2020* (June 2025), Appendix B, and the UN's M49 regions. Don't edit by hand. ${rows.length} codes from ${places.length} places, then ${supplements.length} places the appendix doesn't list.`,
  '',
  "A country's side is its largest religion in 2010 with the unaffiliated set aside: Christian or not (DECISIONS.md). Shares are percentages of the population.",
  '',
  '| Code | Pew place | Side | Largest religion, 2010 (share) | Christian, 2010 | Largest religion, 2020 | UN region | UN sub-region |',
  '| --- | --- | --- | --- | --- | --- | --- | --- |',
  ...rows.map((r) => `| ${r.code} | ${r.pewPlace} | ${side(r)} | ${LABEL[r.largest2010]} (${fmt(r.shares2010[r.largest2010])}) | ${fmt(r.shares2010.christian)} | ${LABEL[r.largest2020]} | ${r.unRegion} | ${r.unSubregion} |`),
  '',
  '## Places the 2025 appendix doesn\'t list',
  '',
  "Each side was settled before any coding (December 7, 2026): Pew's December 2012 report, *The Global Religious Landscape*, where it lists the place (its 2010 figures, folk and other religions counted together as the 2025 report counts them); otherwise the latest census; otherwise the side of the country the place belongs to.",
  '',
  '| Code | Place | Side | Largest religion | How the side was found | UN region | UN sub-region |',
  '| --- | --- | --- | --- | --- | --- | --- |',
  ...supplements.map((r) => `| ${r.code} | ${r.place} | ${r.largest === 'christian' ? 'Christian' : 'not Christian'} | ${LABEL[r.largest]}${r.shares2010 ? ` (${fmt(r.shares2010[r.largest])})` : ''} | ${r.basis} | ${r.unRegion} | ${r.unSubregion} |`),
  '',
  `No permanent population, so no side: ${uninhabited.map((r) => `${r.place} (${r.code})`).join(', ')}.`,
  '',
];
writeFileSync(new URL('../schema/tables/COUNTRIES.md', import.meta.url), md.join('\n'));
console.log(`wrote ${rows.length} codes from ${places.length} places, ${supplements.length} supplements, ${uninhabited.length} uninhabited; religion columns ${RELIGION_COLUMNS.length}`);
