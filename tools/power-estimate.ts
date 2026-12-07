// Drafts the power estimate (prereg/power-estimate.md) for the author to check:
//
//   npm run power -- <path to nderf-raw-data>
//
// Built from the religion menu's answers, NDERF's country tags and the search app's quick
// facts, NDERF's own labels, and published base rates, never from our codes (DECISIONS.md,
// "Decided before writing the registration"). It reads every account's derived record, as
// check:derive does, leaving out the practice pages and the unread holdout and reserve. It never
// reads an item about beings. It changes no test; it shows which comparisons can show little.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { deriveAccount } from '../derive/account.ts';
import { readAccounts, readSearchListing } from '../derive/load.ts';
import { matchSearchEntries } from '../derive/search-site.ts';
import type { NderfReligionOption } from '../schema/codebook-schema.ts';
import { countrySide } from '../schema/tables/countries.ts';
import { exactAbove, exactBelow, probOddsRatio, probWilson, REPLICATES, wilson } from './power-stats.ts';

const dataDir = process.argv[2];
if (!dataDir) {
  console.error('usage: npm run power -- <path to nderf-raw-data>');
  process.exit(1);
}

const oddsToRate = (base: number, or: number) => (or * base) / (1 - base + or * base);

// ─── Counts ─────────────────────────────────────────────────────────────────────────────

type Group = 'catholic' | 'protestant' | 'other_christian' | 'separate' | 'other_religion' | 'unaffiliated' | 'unclassified' | 'no_menu';
const GROUP: Record<NderfReligionOption, Group> = {
  christian_catholic: 'catholic', christian_protestant: 'protestant', christian_other: 'other_christian',
  christian_mormon: 'separate', christian_jehovahs_witness: 'separate', other_new_age: 'separate', other_unitarian_liberal: 'separate',
  muslim: 'other_religion', jewish: 'other_religion', hindu: 'other_religion', buddhist: 'other_religion', native_american: 'other_religion',
  unaffiliated_atheist: 'unaffiliated', unaffiliated_agnostic: 'unaffiliated', unaffiliated_nothing_religious: 'unaffiliated', unaffiliated_nothing_secular: 'unaffiliated',
  other_or_several: 'unclassified', do_not_know: 'unclassified', no_comment: 'unclassified', select: 'unclassified', unrecognized: 'unclassified',
};
const GROUPS: readonly Group[] = ['catholic', 'protestant', 'other_christian', 'separate', 'other_religion', 'unaffiliated', 'unclassified', 'no_menu'];
type Side = 'christian' | 'not_christian' | 'no_tag' | 'conflict';
const SIDES: readonly Side[] = ['christian', 'not_christian', 'no_tag', 'conflict'];

const ids = (file: string): string[] => {
  const j = JSON.parse(readFileSync(new URL(`../samples/${file}`, import.meta.url), 'utf8')) as { ids?: string[]; rounds?: { ids: string[] }[] };
  return j.rounds ? j.rounds.flatMap((r) => r.ids) : j.ids ?? [];
};
const practice = ids('practice.json');
const unread = [...ids('holdout.json'), ...ids('reserve.json')];
const leftOut = new Set([...practice, ...unread]);

const all = readAccounts(dataDir);
const matches = matchSearchEntries(all, readSearchListing(dataDir));
const accounts = all.filter((a) => !leftOut.has(a.id));
const count = new Map<string, number>();
const bump = (g: Group, s: Side) => count.set(`${g}/${s}`, (count.get(`${g}/${s}`) ?? 0) + 1);
let ndeLabel = 0;
let orientationOnly = 0;
let notAsked = 0;
for (const account of accounts) {
  const record = deriveAccount(account, matches.get(account.id)?.entry ?? null);
  const priors = record.parts.map((p) => p.religionField.prior);
  const menu = priors.find((f) => f.status === 'present' && f.value.format === 'menu');
  let group: Group = 'no_menu';
  if (menu && menu.status === 'present' && menu.value.format === 'menu') group = GROUP[menu.value.option];
  else if (priors.some((f) => f.status === 'present')) orientationOnly += 1;
  else if (priors.every((f) => f.status === 'not_asked')) notAsked += 1;
  const codes = new Set(record.tagClaims.countries.filter((c) => c.source !== 'nderf_country_ai' && c.country !== null).map((c) => c.country!));
  const sides = new Set([...codes].map((c) => countrySide(c) ?? 'unknown'));
  const side: Side = codes.size === 0 ? 'no_tag' : sides.size === 1 && !sides.has('unknown') ? ([...sides][0] as Side) : 'conflict';
  bump(group, side);
  if (record.nderf.classificationTokens.includes('nde')) ndeLabel += 1;
}
const N = accounts.length;
const QUALIFYING = ndeLabel / N;
const c = (g: Group, s: Side) => count.get(`${g}/${s}`) ?? 0;
const sum = (gs: readonly Group[], ss: readonly Side[]) => gs.reduce((t, g) => t + ss.reduce((u, s) => u + c(g, s), 0), 0);
const CLASSIFIED: readonly Group[] = ['catholic', 'protestant', 'other_christian', 'separate', 'other_religion', 'unaffiliated'];
/** Projected: pages without a classified menu answer take the classified pages' mix within
 *  their country group, as if every page ended up with a religion. */
const projected = (gs: readonly Group[], ss: readonly Side[]) =>
  ss.reduce((t, s) => {
    const classified = sum(CLASSIFIED, [s]);
    const total = sum(GROUPS, [s]);
    return classified === 0 ? t : t + (sum(gs, [s]) * total) / classified;
  }, 0);
const qual = (n: number) => Math.round(n * QUALIFYING);

// ─── Writing ────────────────────────────────────────────────────────────────────────────

const pct = (x: number, digits = 0) => `${(x * 100).toFixed(digits)}%`;
const int = (x: number) => Math.round(x).toLocaleString('en-US');
const chance = (x: number) => (x >= 0.995 ? 'over 99%' : x < 0.005 ? 'under 1%' : pct(x));
const table = (head: string[], rows: (string | number)[][]) =>
  [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
let seed = 20261207;
const nextSeed = () => (seed += 1);

const out: string[] = [];
const say = (...lines: string[]) => out.push(lines.join('\n\n'), '');

say(
  '# Power estimate (draft)',
  `Generated by \`tools/power-estimate.ts\` on ${new Date().toISOString().slice(0, 10)}, for the author to check before the registration is written. It changes no test. It shows how much each registered comparison can show, backing the cells declared descriptive. It uses the religion menu's answers, NDERF's country tags and the search app's quick facts, NDERF's own labels, and published base rates. It uses none of our codes, and it reads no item about beings. Where no rate is published, it uses a range of assumed rates, marked as assumed.`,
);

say(
  '## What it is built from',
  `- **Accounts:** ${int(N)}, every account except the ${practice.length} practice pages (left out of the tests) and the ${unread.length} holdout and reserve pages (unread until the freeze). Those ${unread.length} will be analyzed too, so the real groups are about ${pct(unread.length / N)} larger than shown.`,
  `- **Who qualifies:** our definition is coded, so it can't be used here. NDERF labels ${int(ndeLabel)} of these accounts "NDE" (${pct(QUALIFYING)}), and that share stands in for the share with a qualifying experience. Every group below is multiplied by it.`,
  `- **Religion:** the menu's answer to the item on prior religion, on the forms that have that menu. ${int(orientationOnly)} accounts are on older forms that ask liberal, moderate, or conservative instead, and ${int(notAsked)} are on forms that don't ask. The coded religion fills those in after the freeze. "Menu only" counts are therefore floors. "Projected" counts assume every page ends up with a religion, in the same mix as the menu answers within its country group. That's a ceiling, since some won't.`,
  `- **Country:** NDERF's tags and the search app's quick facts. The person's own statement is coded, so it isn't here. Pages with neither (${int(sum(GROUPS, ['no_tag']))}) are mostly ones where the US is presumed. The cross table leaves those pages out, and the sensitivity analysis adds them back on the Christian side.`,
);

const label: Record<Group, string> = {
  catholic: 'Catholic', protestant: 'Protestant', other_christian: 'Other Christian',
  separate: 'Latter-day Saint, Jehovah\'s Witness, New Age, Unitarian (reported separately)',
  other_religion: 'Muslim, Jewish, Hindu, Buddhist, Native American', unaffiliated: 'Unaffiliated (four menu options)',
  unclassified: 'Other or several faiths, don\'t know, no comment, unreadable', no_menu: 'No menu answer (older forms, or not asked)',
};
say(
  '## Group sizes (accounts, before the qualifying share)',
  table(
    ['Prior religion (menu)', 'Christian-side country', 'Other country', 'No tagged country', 'Tags disagree', 'Total'],
    [...GROUPS.map((g) => [label[g], ...SIDES.map((s) => int(c(g, s))), int(sum([g], SIDES))]), ['All', ...SIDES.map((s) => int(sum(GROUPS, [s]))), int(N)]],
  ),
);

// Question 1
const q1Rates = [
  [0.07, 'Long, interview: about 7%'],
  [0.13, 'Hiller (2020): 13% of 62'],
  [0.148, 'Tressoldi and Long (2023): 14.8% of accounts describing God'],
] as const;
const q1N = [qual(N), qual(N + unread.length)];
say(
  '## Question 1: the Jesus rate against Miller\'s 18 percent',
  `About ${int(q1N[0])} people qualify (${int(q1N[1])} with the holdout and reserve). The rates are published NDERF figures. None defines an encounter as this study does.`,
  table(
    ['True rate (source)', 'Interval width (±)', 'Chance the interval is entirely below 18%', 'Chance it is entirely below 11.7%'],
    q1Rates.map(([p, src]) => {
      const [lo, hi] = wilson(Math.round(p * q1N[0]), q1N[0]);
      return [`${pct(p, 1)} (${src})`, `${((hi - lo) * 50).toFixed(1)} points`, chance(probWilson(q1N[0], p, (_, h) => h < 0.18)), chance(probWilson(q1N[0], p, (_, h) => h < 0.117))];
    }),
  ),
  'Question 1 is well powered at any plausible rate. Whether the stronger reading (below 11.7 percent) holds depends on the true rate, not on the sample size.',
);

// Question 2
const christians: Group[] = ['catholic', 'protestant', 'other_christian'];
const q2Cells = [
  ['Primary (tags only), menu only', ['christian'], false],
  ['Primary (tags only), projected', ['christian'], true],
  ['Sensitivity (presumed US added), menu only', ['christian', 'no_tag'], false],
  ['Sensitivity (presumed US added), projected', ['christian', 'no_tag'], true],
] as const;
const nonChristianDefs = [
  ['Other religions only', ['other_religion']],
  ['Other religions and the unaffiliated', ['other_religion', 'unaffiliated']],
] as const;
const P1 = [0.02, 0.05, 0.1];
const P2 = [0.002, 0.005, 0.01];
const q2Rows: (string | number)[][] = [];
const q2Grids: string[] = [];
for (const [defLabel, def] of nonChristianDefs) {
  for (const [cellLabel, sides, proj] of q2Cells) {
    const n1 = qual(proj ? projected(def, sides) : sum(def, sides));
    const n2 = qual(proj ? projected(christians, sides) : sum(christians, sides));
    const power = (p1: number, p2: number) => probOddsRatio(n1, p1, n2, p2, (a, k) => exactAbove(a, n1, k, n2, 1, 0.95), nextSeed());
    q2Rows.push([defLabel, cellLabel, int(n1), int(n2), (n1 * 0.05).toFixed(1), (n2 * 0.005).toFixed(1), chance(power(0.05, 0.005))]);
    q2Grids.push(
      `**${defLabel}; ${cellLabel}** (${int(n1)} non-Christians, ${int(n2)} Christians): chance the interval lies above 1.`,
      '',
      table(['Non-Christians\' Jesus rate', ...P2.map((p) => `Christians' other-tradition rate ${pct(p, 1)}`)], P1.map((p1) => [pct(p1), ...P2.map((p2) => chance(power(p1, p2)))])),
      '',
    );
  }
}
const descN = qual(sum(['other_religion'], ['not_christian']));
const descNU = qual(sum(['other_religion', 'unaffiliated'], ['not_christian']));
say(
  '## Question 2: figures crossing traditions',
  'No rate is published for Jesus among non-Christians, or for Christians meeting another tradition\'s figure, so both are assumed: 2, 5, or 10 percent for the first, and 0.2, 0.5, or 1 percent for the second. The test supports Miller\'s premise when the odds ratio\'s 95 percent interval lies above 1. Two things change the group sizes a great deal. One is whether "non-Christians" includes the unaffiliated. After this estimate was first drafted, the author decided it does (December 7, 2026), with other religions alone and the unaffiliated alone each reported beside it. The other is that the cross table leaves out pages where the US is presumed. The middle scenario (5 percent against 0.5 percent):',
  table(['Non-Christians', 'Pages', 'Non-Christians', 'Christians', 'Expected Jesus claims', 'Expected other-tradition claims', 'Chance the interval lies above 1'], q2Rows),
  `The cell declared descriptive, non-Christians living where Christianity isn't the largest religion, holds about ${int(descN)} qualifying people from other religions, or ${int(descNU)} with the unaffiliated. At 2 to 10 percent, that's about ${(descN * 0.02).toFixed(0)} to ${(descN * 0.1).toFixed(0)} Jesus claims${(descN * 0.1).toFixed(0) === (descNU * 0.1).toFixed(0) && (descN * 0.02).toFixed(0) === (descNU * 0.02).toFixed(0) ? ' either way' : `, or ${(descNU * 0.02).toFixed(0)} to ${(descNU * 0.1).toFixed(0)} with the unaffiliated`}.`,
  '### Every scenario',
  ...q2Grids,
);

// Question 3
const cath = [qual(sum(['catholic'], SIDES)), qual(projected(['catholic'], SIDES))];
const prot = [qual(sum(['protestant'], SIDES)), qual(projected(['protestant'], SIDES))];
const maryBase = [0.002, 0.005, 0.01];
const maryRows: (string | number)[][] = [];
for (const [i, lbl] of [[0, 'menu only'], [1, 'projected']] as const) {
  for (const base of maryBase) {
    for (const or of [1, 2, 4]) {
      const pc = oddsToRate(base, or);
      const above = probOddsRatio(cath[i], pc, prot[i], base, (a, k) => exactAbove(a, cath[i], k, prot[i], 2, 0.95), nextSeed());
      const below = probOddsRatio(cath[i], pc, prot[i], base, (a, k) => exactBelow(a, cath[i], k, prot[i], 2, 0.95), nextSeed());
      maryRows.push([lbl, pct(base, 1), or, (cath[i] * pc).toFixed(1), (prot[i] * base).toFixed(1), chance(above), chance(below), chance(1 - above - below)]);
    }
  }
}
const womenRows = [0.01, 0.03, 0.05].flatMap((base) =>
  ([[0, 'menu only'], [1, 'projected']] as const).map(([i, lbl]) => [lbl, pct(base), chance(probOddsRatio(cath[i], base, prot[i], base, (a, k) => exactAbove(a, cath[i], k, prot[i], 0.5, 0.9) && exactBelow(a, cath[i], k, prot[i], 2, 0.9), nextSeed()))]),
);
say(
  '## Question 3: Mary',
  `About ${int(cath[0])} qualifying Catholics and ${int(prot[0])} Protestants answer the menu (${int(cath[1])} and ${int(prot[1])} projected). No Mary rate is published for NDERF, so Protestants' rate is assumed at 0.2, 0.5, or 1 percent, with the true odds ratio 1, 2, or 4.`,
  `**Do fewer than 1% report meeting the Virgin Mary?** Among all ${int(q1N[0])} qualifying people, the chance the interval's upper end is below 1 percent: ${[0.003, 0.006, 0.008].map((p) => `${chance(probWilson(q1N[0], p, (_, h) => h < 0.01))} if the true rate is ${pct(p, 1)}`).join('; ')}.`,
  '**Catholics against Protestants** (the test: the interval entirely above 2, or entirely below 2):',
  table(['Pages', 'Protestants\' rate', 'True odds ratio', 'Expected Catholic claims', 'Expected Protestant claims', 'Entirely above 2', 'Entirely below 2', 'Inconclusive'], maryRows),
  '**Unidentified women who interact with the experiencer, Catholics against Protestants** (the equivalence test: the 90 percent interval within 0.5 to 2, when the true odds ratio is 1; base rates assumed):',
  table(['Pages', 'Rate in both groups', 'Chance of showing similarity'], womenRows),
);

// Secondary questions with thresholds
const under1 = [0.001, 0.003, 0.006].map((p) => `${chance(probWilson(q1N[0], p, (_, h) => h < 0.01))} if the true rate is ${pct(p, 1)}`).join('; ');
const deadRows = [0.13, 0.25].flatMap((share) => [0.74, 0.8].map((d) => {
  const n = Math.round(q1N[0] * share);
  return [pct(share), int(n), pct(d), chance(probWilson(n, d, (lo) => lo > 2 / 3)), chance(probWilson(n, d, (_, hi) => hi < 2 / 3))];
}));
say(
  '## Secondary questions with a threshold',
  `**Fewer than 1 percent** (each creedal doctrine, affirmed and denied; the folkloric and mechanical negative controls; non-religious historical figures). The chance the upper end is below 1 percent among ${int(q1N[0])} people: ${under1}.`,
  '**The dead against the living.** Kelly (2001) found deceased people in 74 of 553 cases (13 percent). NDERF\'s questionnaire asks about the dead directly, so 25 percent is also shown. Kelly\'s counts put the share of the dead at 74 to 87 percent. The prediction holds if the interval\'s lower end is above two-thirds.',
  table(['People meeting someone they knew', 'Number', 'True share of the dead', 'Chance the lower end is above two-thirds', 'Chance the upper end is below two-thirds'], deadRows),
);

say(
  '## What this shows',
  '- Question 1, the creedal doctrines, the negative controls, and the dead against the living are well powered at any plausible rate.',
  '- Question 2 depends on two choices more than on the rates: whether the unaffiliated count as non-Christians, and whether pages where the US is presumed are in the cross table. With other religions only and tagged countries only, the comparison has almost no power; with the unaffiliated included, as decided, it has reasonable power even before the coded religion fills in the older forms.',
  '- In question 3, Mary\'s rarity can be shown, but the Catholic-against-Protestant test is likely to be inconclusive unless Mary is far more common than expected, since the expected number of claims is in single digits. The equivalence test for unidentified women needs that rate to be several percent.',
  '- The cell declared descriptive is descriptive in fact: a handful of claims at most.',
);

say(
  '## Method',
  '- Single rates: the exact chance, over the binomial distribution, that the 95 percent Wilson interval meets the threshold.',
  `- Odds ratios: ${int(REPLICATES)} simulated samples per scenario (seeded, so the figures repeat), each judged by the exact conditional interval for the odds ratio (the one Fisher's exact test gives), which stays honest when a group has no claims or only one or two. This is unadjusted, a stand-in for the registered regressions, which adjust for length, posting year, form, and translation. When a group has no claims, the registration reports a case listing, not a regression.`,
  '- Group sizes are accounts times the qualifying share, rounded.',
);

mkdirSync(new URL('../prereg/', import.meta.url), { recursive: true });
writeFileSync(new URL('../prereg/power-estimate.md', import.meta.url), out.join('\n'));
console.log(`wrote prereg/power-estimate.md (${N} accounts; qualifying share ${pct(QUALIFYING, 1)})`);
