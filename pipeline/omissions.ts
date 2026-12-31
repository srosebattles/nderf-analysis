// Looks for sensitive content the coder may have left out, in two ways that don't rely on its word.
//
// Ticked boxes: the questionnaire's life-threat item has
// boxes for "Suicide attempt" and "Drug or medication overdose", read by rule and never by the
// model, so where a box is ticked and the coder recorded nothing, the page is worth a look. It
// changes no code: the resolver already sets both flags from either source (resolve/area1.ts).
//
// Words: no questionnaire box covers abuse or assault, so the account's own text is searched for a fixed
// list of words, and a page that has one where the coder recorded nothing is worth a look. A word isn't
// a finding: it may be about someone else, which the coder is told to leave out. A page with none of the
// words can still hold a case, described in other words or in another language.

import type { ScrapedAccount } from '../derive/input.ts';
import type { AbuseStatement, DerivedRecord } from '../schema/codebook-schema.ts';
import { describedByQuestionnaire, type EpisodeRuleInput, OVERDOSE_CAUSE, SUICIDE_CAUSE } from '../resolve/area1.ts';

export type SensitiveCause = 'suicide_attempt' | 'overdose';
const BOXES: readonly [SensitiveCause, string][] = [['suicide_attempt', SUICIDE_CAUSE], ['overdose', OVERDOSE_CAUSE]];

/** One ticked box. `coded` is whether an episode those answers describe carries the code;
 *  `not_joined` means the page has no first-run record at all. */
export interface TickedBox { accountId: string; part: number; cause: SensitiveCause; outcome: 'coded' | 'not_coded' | 'not_joined' }

type Derived = Pick<DerivedRecord, 'accountId'> & { parts: readonly Pick<DerivedRecord['parts'][number], 'index' | 'lifeThreat'>[] };

/** Every ticked box on the pages a run covered, joined or not. */
export function tickedBoxes(records: readonly EpisodeRuleInput[], notJoined: readonly string[], derived: readonly Derived[]): TickedBox[] {
  const byId = new Map(records.map((r) => [r.accountId, r]));
  const left = new Set(notJoined);
  return derived.flatMap((d) => {
    const record = byId.get(d.accountId);
    if (!record && !left.has(d.accountId)) return [];
    return d.parts.flatMap((part) => {
      if (part.lifeThreat.status !== 'present') return [];
      const { causes } = part.lifeThreat.value;
      return BOXES.filter(([, label]) => causes.includes(label)).map(([cause]): TickedBox => {
        const coded = record && describedByQuestionnaire(record, part.index).some(({ circumstance: c }) => (cause === 'overdose' ? c.overdose !== null : c.suicideAttempt));
        return { accountId: d.accountId, part: part.index, cause, outcome: !record ? 'not_joined' : coded ? 'coded' : 'not_coded' };
      });
    });
  });
}

/** Fixed before the freeze. Whole words, in any case. `sexual` words call for a sexual entry; `any`
 *  words for an entry of some type. Substance abuse and heart, asthma, and panic attacks are left
 *  out by what the lists ask for. */
export const ABUSE_WORDS = {
  sexual: [
    'rap(?:e|ed|es|ing|ist|ists)', 'molest(?:ed|er|ing|ation)?', 'incest(?:uous)?',
    'sexual(?:ly)? (?:abus(?:e|ed|er|ing|ive)|assault(?:ed)?|violence|violated|attack(?:ed)?)', 'forced (?:himself|herself|themselves) (?:on|onto|upon) me',
  ],
  any: [
    'abus(?:ed|ive|er|ers)', '(?:physical|emotional|mental|verbal|child|childhood|domestic|spousal)(?: and \\w+)? (?:abuse|violence)', 'assault(?:ed|er|s)?',
    '(?:my|the) attackers?', 'attacked me', 'mugged', 'strangled', '(?:beat|beaten|beating) (?:me|up|by)', '(?:gun|knife) ?point',
  ],
} as const;
const counters = Object.fromEntries(Object.entries(ABUSE_WORDS).map(([k, list]) => [k, new RegExp(`(?<![\\p{L}\\p{N}])(?:${list.join('|')})(?![\\p{L}\\p{N}])`, 'giu')])) as Record<keyof typeof ABUSE_WORDS, RegExp>;

/** How many of each kind of word the account's own text holds. NDERF's question wording isn't searched. */
export function abuseWords(account: ScrapedAccount): { sexual: number; any: number } {
  const text = account.parts.flatMap((p) => [p.narrative, ...p.qa.map((q) => q.response)]).join('\n').replace(/\s+/g, ' ');
  const count = (re: RegExp) => text.match(re)?.length ?? 0;
  return { sexual: count(counters.sexual), any: count(counters.any) };
}

/** A page whose words suggest abuse or assault. `coded`: the coder recorded an entry of the kind the
 *  words call for. `not_asked`: the run's prompt had no such field. */
export interface AbuseWordPage { accountId: string; kind: 'sexual' | 'any'; words: number; outcome: 'coded' | 'not_coded' | 'not_joined' | 'not_asked' }

/** One entry per page with any of the words, by its strongest kind. */
export function abuseWordPages(
  records: readonly { accountId: string; abuseAndAssault?: readonly Pick<AbuseStatement, 'type'>[] | null }[], notJoined: readonly string[], accounts: ReadonlyMap<string, ScrapedAccount>,
): AbuseWordPage[] {
  const byId = new Map(records.map((r) => [r.accountId, r]));
  return [...byId.keys(), ...notJoined.filter((id) => !byId.has(id))].flatMap((accountId): AbuseWordPage[] => {
    const account = accounts.get(accountId);
    if (!account) throw new Error(`${accountId} is not in the data`);
    const found = abuseWords(account);
    const kind = found.sexual > 0 ? 'sexual' : found.any > 0 ? 'any' : null;
    if (kind === null) return [];
    const record = byId.get(accountId);
    const entries = record?.abuseAndAssault ?? null;
    const outcome = !record ? 'not_joined' : entries === null ? 'not_asked' : entries.some((e) => kind === 'any' || e.type === 'sexual') ? 'coded' : 'not_coded';
    return [{ accountId, kind, words: found[kind], outcome }];
  });
}
