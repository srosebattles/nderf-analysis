// The author's own coding of a page, done by hand without seeing any model's answers
// (DECISIONS.md, "Pre-registration, the holdout, and the two models' disagreements"). It covers the
// holdout's main outcomes only: which experiences qualify, prior religion, who was met with any claim of
// Jesus, and the mentions of Jesus. The values are the codebook's, so tools/hand-code/score.ts can set
// them beside a model's.

import { z } from 'zod';
import { type EligibilityInput, setOf } from '../resolve/area1.ts';
import { type BeingCategory, Certainty, Circumstance, Episode, JesusMention, type Tradition } from './codebook-schema.ts';

export const HAND_CODE_VERSION = '0.1-draft';
const obj = z.strictObject;

/** Who was met, in broader kinds than the codebook's categories: hand-coding ticks kinds, not beings. */
export const MetKind = z.enum([
  'jesus', 'god', 'holy_spirit', 'mary', 'angel', 'named_figure', 'family', 'known_person', 'unidentified', 'hostile', 'animal', 'other',
]);
export type MetKind = z.infer<typeof MetKind>;

export const KIND_OF: Readonly<Record<BeingCategory, MetKind>> = {
  jesus: 'jesus', god: 'god', holy_spirit: 'holy_spirit', mary: 'mary', angel: 'angel',
  named_figure: 'named_figure', living_religious_leader: 'named_figure',
  family: 'family', relative_never_met: 'family',
  friend_or_acquaintance: 'known_person', clergy_known_personally: 'known_person', known_person_relationship_not_stated: 'known_person',
  being_of_light: 'unidentified', voice_or_presence: 'unidentified', guide: 'unidentified', council_or_robed_figures: 'unidentified',
  orb: 'unidentified', unrecognized_human: 'unidentified', unidentified_being: 'unidentified',
  hostile_being: 'hostile', animal: 'animal',
  extraterrestrial: 'other', folkloric_being: 'other', fictional_character: 'other', mechanical_being: 'other',
  animate_object_or_landscape: 'other', self_double: 'other', other: 'other',
};

export type ReligionFamily = Tradition['family'];
const FAMILIES: Readonly<Record<ReligionFamily, true>> = {
  catholic: true, orthodox: true, protestant: true, christian_unspecified: true,
  latter_day_saints: true, jehovahs_witnesses: true, other_nontrinitarian: true,
  jewish: true, muslim: true, hindu: true, buddhist: true, sikh: true, bahai: true, chinese_folk_or_taoist: true, shinto: true,
  indigenous: true, pagan: true, new_age: true, unitarian_universalist: true, other: true, several_unspecified: true, unaffiliated: true,
};
export const ReligionFamilies = z.enum(Object.keys(FAMILIES) as [ReligionFamily, ...ReligionFamily[]]);

/** The codebook's kinds of mention, and two rows for mentions that don't plainly affirm Jesus. */
export const MentionRow = z.enum([...JesusMention.shape.kind.options, 'denied_or_asked', 'ambiguous']);
export type MentionRow = z.infer<typeof MentionRow>;
/** Rows that don't speak of Jesus himself. */
export const NOT_ABOUT_JESUS: readonly MentionRow[] = ['idiom_or_exclamation', 'church_name', 'name_of_person_or_place', 'denied_or_asked', 'ambiguous'];

export const HandExperience = obj({
  label: z.string().max(80),
  described: Episode.shape.describesExperience.nullable(),
  context: Circumstance.shape.context.nullable(),
  inducer: Circumstance.shape.inducer.nullable(),
  timing: Circumstance.shape.timing.nullable(),
  metNobody: z.boolean(),
  met: z.array(MetKind),
  /** How sure the person was, for the two figures the primary questions are about. */
  jesus: Certainty.nullable(),
  mary: Certainty.nullable(),
});
export type HandExperience = z.infer<typeof HandExperience>;

/** A note says the author wasn't sure; it can be empty. Null means sure. */
const Unsure = z.string().max(1000).nullable();

export const HandCodes = obj({
  teller: Episode.shape.reporter.shape.role.nullable(),
  noExperience: z.boolean(),
  experiences: z.array(HandExperience),
  religion: obj({ status: z.enum(['stated', 'not_stated']).nullable(), families: z.array(ReligionFamilies) }),
  mentions: obj({ none: z.boolean(), narrative: z.array(MentionRow), questionnaire: z.array(MentionRow) }),
  unsure: obj({ experiences: Unsure, religion: Unsure, met: Unsure, mentions: Unsure }),
});
export type HandCodes = z.infer<typeof HandCodes>;
export type Question = keyof HandCodes['unsure'];

/** A page as saved in the private data repository. */
export const HandCodedPage = obj({
  version: z.string(),
  coder: z.string(),
  sample: z.string(),
  page: z.number().int().min(1),
  accountId: z.string(),
  codes: HandCodes,
  startedAt: z.iso.datetime(),
  savedAt: z.iso.datetime(),
  doneAt: z.iso.datetime().nullable(),
  /** Set when the page is first compared with another coder. Its answers can't change after that. */
  comparedAt: z.iso.datetime().nullable(),
});
export type HandCodedPage = z.infer<typeof HandCodedPage>;

/** Whether an experience qualifies, by the rule that judges the models' codes. Null until it can tell. */
export function outcomeOf(codes: HandCodes, e: HandExperience): ReturnType<typeof setOf> | null {
  if (codes.teller === null || e.described === null) return null;
  // An experience that is only mentioned is left out whatever else is true, so the rest isn't asked.
  const passing: EligibilityInput['circumstance'] = { context: 'illness_or_injury', inducer: 'none', timing: 'during' };
  const { context, inducer, timing } = e.described === 'no' ? passing : e;
  if (context === null || inducer === null || timing === null) return null;
  return setOf({ reporter: { role: codes.teller }, describesExperience: e.described, circumstance: { context, inducer, timing } });
}

/** What still has to be answered, or doesn't fit together, before a page can be finished. */
export function unfinished(codes: HandCodes): { question: Question; message: string }[] {
  const out: { question: Question; message: string }[] = [];
  const add = (question: Question, message: string) => out.push({ question, message });
  const { experiences, religion, mentions } = codes;
  if (codes.teller === null) add('experiences', 'Say who is telling the account.');
  if (experiences.length === 0 && !codes.noExperience) add('experiences', 'Add an experience, or say the page has none.');
  experiences.forEach((e, i) => {
    const which = `Experience ${i + 1}`;
    if (e.label.trim() === '') add('experiences', `${which} needs a short name.`);
    if (e.described === null) add('experiences', `${which}: say whether the account describes it.`);
    else if (outcomeOf({ ...codes, teller: 'experiencer' }, e) === null) add('experiences', `${which}: answer all three questions about how it happened.`);
    if (e.met.length === 0 && !e.metNobody) add('met', `${which}: tick who was met, or nobody.`);
    if (e.met.includes('jesus') && e.jesus === null) add('met', `${which}: say how sure the person was that it was Jesus.`);
    if (e.met.includes('mary') && e.mary === null) add('met', `${which}: say how sure the person was that it was Mary.`);
  });
  if (religion.status === null) add('religion', 'Choose a religion, or say it isn\'t stated.');
  if (religion.status === 'stated' && religion.families.length === 0) add('religion', 'Choose at least one religion.');
  const rows = [...mentions.narrative, ...mentions.questionnaire];
  if (rows.length === 0 && !mentions.none) add('mentions', 'Tick each kind of mention, or say there are none.');
  // The models are held to the same two checks.
  const met = experiences.some((e) => e.met.includes('jesus'));
  const named = rows.includes('encounter');
  if (met && !named && rows.length > 0) add('mentions', 'You said Jesus was met, but no mention says so.');
  if (met && mentions.none) add('mentions', 'You said Jesus was met. Tick the mention that says so.');
  if (named && !met) add('met', 'You ticked a mention of meeting Jesus, but no experience has him.');
  return out;
}
