// Sets one coder's work beside another's, page by page, on the holdout's main outcomes. Both sides are
// first reduced to the same few facts about a page, so a model's record and a person's hand codes are
// compared on equal terms. Nothing here decides who was right.

import { type DerivedEpisodeInput, resolveEpisodes } from '../../resolve/area1.ts';
import { type DerivedReligionInput, resolveReligion } from '../../resolve/area2.ts';
import type { FirstRunRecord } from '../../schema/first-run.ts';
import { type HandCodedPage, KIND_OF, type MentionRow, MetKind, NOT_ABOUT_JESUS, outcomeOf } from '../../schema/hand-code.ts';
import { wilson } from '../power-stats.ts';

export interface PageFacts {
  /** Labels of the qualifying experiences, and of the rest. */
  qualifying: string[];
  others: string[];
  /** Religion families before the experience, sorted; empty when it isn't stated. */
  religion: string[];
  /** Everyone met in any experience, people really in the room left out. */
  met: Set<MetKind>;
  jesusInQualifying: boolean;
  mentions: Set<MentionRow>;
}

export function factsFromHand({ codes }: Pick<HandCodedPage, 'codes'>): PageFacts {
  const qualifies = codes.experiences.map((e) => outcomeOf(codes, e)?.analysisSet === 'primary');
  return {
    qualifying: codes.experiences.filter((_, i) => qualifies[i]).map((e) => e.label),
    others: codes.experiences.filter((_, i) => !qualifies[i]).map((e) => e.label),
    religion: [...codes.religion.families].sort(),
    met: new Set(codes.experiences.flatMap((e) => e.met)),
    jesusInQualifying: codes.experiences.some((e, i) => qualifies[i] && e.met.includes('jesus')),
    mentions: new Set([...codes.mentions.narrative, ...codes.mentions.questionnaire]),
  };
}

/** The row of the hand-coding page a model's mention belongs in, or null for a title that names someone else. */
function rowOf(m: FirstRunRecord['jesusMentions'][number]): MentionRow | null {
  if (m.kind === 'idiom_or_exclamation' || m.kind === 'church_name' || m.kind === 'name_of_person_or_place') return m.kind;
  if (m.refersTo === 'not_jesus') return null;
  if (m.refersTo === 'ambiguous') return 'ambiguous';
  return m.polarity === 'affirmative' ? m.kind : 'denied_or_asked';
}

export function factsFromRecord(r: FirstRunRecord, derived: DerivedEpisodeInput & DerivedReligionInput): PageFacts {
  const episodes = resolveEpisodes(r, derived);
  const qualifies = (id: string) => episodes.qualifyingEpisodeIds.includes(id);
  const met = r.encounters.filter((e) => e.presence !== 'physically_present');
  // A being that was ever named isn't also "never identified".
  const kinds = (e: (typeof met)[number]) => {
    const all = e.identity.map((c) => KIND_OF[c.category]);
    return all.some((k) => k !== 'unidentified') ? all.filter((k) => k !== 'unidentified') : all;
  };
  return {
    qualifying: r.episodes.filter((e) => qualifies(e.episodeId)).map((e) => e.label),
    others: r.episodes.filter((e) => !qualifies(e.episodeId)).map((e) => e.label),
    religion: [...new Set(resolveReligion(r, derived, episodes).prior.traditions.map((t) => t.family))].sort(),
    met: new Set(met.flatMap(kinds)),
    jesusInQualifying: met.some((e) => qualifies(e.episodeId) && kinds(e).includes('jesus')),
    mentions: new Set(r.jesusMentions.map(rowOf).filter((x) => x !== null)),
  };
}

const speaksOfJesus = (f: PageFacts) => [...f.mentions].some((m) => !NOT_ABOUT_JESUS.includes(m));

/** Cohen's kappa: agreement beyond what chance alone would give. Null when it can't be calculated. */
export function kappa(pairs: readonly (readonly [string, string])[]): number | null {
  const n = pairs.length;
  const share = (side: 0 | 1, v: string) => pairs.filter((p) => p[side] === v).length / n;
  const expected = [...new Set(pairs.flat())].reduce((s, v) => s + share(0, v) * share(1, v), 0);
  const observed = pairs.filter(([a, b]) => a === b).length / n;
  return n === 0 || expected === 1 ? null : (observed - expected) / (1 - expected);
}

export interface Ratio { k: number; n: number; low: number; high: number }
const ratio = (k: number, n: number): Ratio | null => {
  if (n === 0) return null;
  const [low, high] = wilson(k, n);
  return { k, n, low, high };
};

export interface Agreement { name: string; agree: Ratio | null; kappa: number | null; apart: { page: number; reference: string; other: string }[] }
export interface Detection { name: string; found: Ratio | null; accepted: Ratio | null; missed: number[]; extra: number[] }
export interface Score { pages: number; agreements: Agreement[]; detections: Detection[] }

export interface Pair { page: number; reference: PageFacts; other: PageFacts }

const list = (values: readonly string[], empty: string) => (values.length ? values.join(', ') : empty);

export function score(pairs: readonly Pair[]): Score {
  const agreement = (name: string, key: (f: PageFacts) => string, show = key): Agreement => {
    const apart = pairs.filter((p) => key(p.reference) !== key(p.other));
    return {
      name, agree: ratio(pairs.length - apart.length, pairs.length), kappa: kappa(pairs.map((p) => [key(p.reference), key(p.other)] as const)),
      apart: apart.map((p) => ({ page: p.page, reference: show(p.reference), other: show(p.other) })),
    };
  };
  const detection = (name: string, has: (f: PageFacts) => boolean): Detection => {
    const both = pairs.filter((p) => has(p.reference) && has(p.other)).length;
    const missed = pairs.filter((p) => has(p.reference) && !has(p.other)).map((p) => p.page);
    const extra = pairs.filter((p) => !has(p.reference) && has(p.other)).map((p) => p.page);
    return { name, found: ratio(both, both + missed.length), accepted: ratio(both, both + extra.length), missed, extra };
  };
  return {
    pages: pairs.length,
    agreements: [
      agreement('Number of qualifying experiences', (f) => String(f.qualifying.length), (f) => `${f.qualifying.length} (${list([...f.qualifying, ...f.others.map((l) => `${l}: doesn't qualify`)], 'none')})`),
      agreement('Religion before', (f) => list(f.religion, 'not stated')),
    ],
    detections: [
      detection('Met Jesus', (f) => f.met.has('jesus')),
      detection('Met Jesus in a qualifying experience', (f) => f.jesusInQualifying),
      detection('Speaks of Jesus', speaksOfJesus),
      ...MetKind.options.filter((k) => k !== 'jesus').map((k) => detection(`Met: ${k.replaceAll('_', ' ')}`, (f) => f.met.has(k))),
    ],
  };
}
