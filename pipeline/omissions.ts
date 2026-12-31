// Looks for sensitive content the coder may have left out. The questionnaire's life-threat item has
// boxes for "Suicide attempt" and "Drug or medication overdose", read by rule and never by the
// model, so where a box is ticked and the coder recorded nothing, the page is worth a look. It
// changes no code: the resolver already sets both flags from either source (resolve/area1.ts).

import type { DerivedRecord } from '../schema/codebook-schema.ts';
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
