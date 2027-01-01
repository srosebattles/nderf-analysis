// The wording of the hand-coding page. The rules are short versions of prompts/, which the page links to.
// Runs in the browser, so it may import types only.

import type { HandCodes, HandExperience, MentionRow, MetKind, Question, ReligionFamily } from '../../schema/hand-code.ts';

type Labels<T extends string> = Readonly<Record<T, string>>;
type Filled<K extends keyof HandExperience> = NonNullable<HandExperience[K]> & string;

export const TELLER: Labels<NonNullable<HandCodes['teller']>> = {
  experiencer: 'The person it happened to',
  experiencer_assisted: 'The person, with someone writing it down',
  relative: 'A relative',
  clinician: 'A doctor or nurse',
  other: 'Someone else',
  unknown: 'Can\'t tell',
};
export const DESCRIBED: Labels<Filled<'described'>> = {
  yes: 'Yes',
  partial: 'Only part of it, or a summary',
  no: 'No, it\'s only mentioned',
};
export const CONTEXT: Labels<Filled<'context'>> = {
  illness_or_injury: 'They were ill or injured',
  threat_without_injury: 'Their life was at risk, with no injury',
  someone_elses_death: 'Someone else was dying',
  none: 'None of these',
  unclear: 'Can\'t tell',
};
export const INDUCER: Labels<Filled<'inducer'>> = {
  none: 'No',
  recreational_drugs: 'Drugs or alcohol, short of an overdose',
  meditation_or_practice: 'Meditation, or trying to leave the body',
  sleep_or_dream: 'Sleep or a dream',
  anesthesia_without_complication: 'Anesthesia, with nothing going wrong',
  unclear: 'Can\'t tell',
};
export const TIMING: Labels<Filled<'timing'>> = {
  during: 'During the danger or illness',
  after: 'Afterward, while recovering',
  unrelated: 'At some unrelated time',
  unclear: 'Can\'t tell',
};
export const MET: Labels<MetKind> = {
  jesus: 'Jesus',
  god: 'God',
  holy_spirit: 'The Holy Spirit',
  mary: 'Mary',
  angel: 'An angel',
  named_figure: 'Another named figure: a saint, another religion\'s figure, someone famous',
  family: 'A relative, including one they never met',
  known_person: 'A friend or someone else they knew',
  unidentified: 'Someone never identified: a light, a voice, a guide, a stranger',
  hostile: 'A demon or other hostile being',
  animal: 'An animal',
  other: 'Something else: an alien, a fictional character, a talking tree',
};
export const CERTAINTY: Labels<Filled<'jesus'>> = {
  asserted: 'They say it was',
  hedged: 'They think so, or wonder',
  resemblance: 'It only looked like',
};
export const RELIGIONS: readonly [string, Partial<Labels<ReligionFamily>>][] = [
  ['Christian', { catholic: 'Catholic', orthodox: 'Orthodox', protestant: 'Protestant', christian_unspecified: 'Christian, no church named' }],
  ['Non-Trinitarian', { latter_day_saints: 'Latter-day Saint', jehovahs_witnesses: 'Jehovah\'s Witness', other_nontrinitarian: 'Another non-Trinitarian group' }],
  ['Other religions', {
    jewish: 'Jewish', muslim: 'Muslim', hindu: 'Hindu', buddhist: 'Buddhist', sikh: 'Sikh', bahai: 'Bahá\'í', chinese_folk_or_taoist: 'Chinese folk or Taoist',
    shinto: 'Shinto', indigenous: 'Indigenous', pagan: 'Pagan', new_age: 'New Age', unitarian_universalist: 'Unitarian Universalist', other: 'Another religion',
  }],
  ['Neither', { unaffiliated: 'No religion, atheist, or agnostic', several_unspecified: 'Believes in many, names none' }],
];
export const MENTIONS: Labels<MentionRow> = {
  encounter: 'They met him',
  talk_with_another_being: 'A being spoke of him, or was asked about him',
  prayer_or_invocation: 'They prayed to him or called his name',
  own_faith_or_belief: 'Their own faith or view of him',
  doctrinal_statement: 'A claim about him, such as that he is God',
  someone_elses: 'Someone else\'s faith or words',
  other: 'Something else',
  denied_or_asked: 'They say it wasn\'t him, or only ask',
  ambiguous: '"Lord," "Savior," or "Christ consciousness," unclear who',
  idiom_or_exclamation: 'An exclamation, such as "Jesus!"',
  church_name: 'The name of a church',
  name_of_person_or_place: 'A person or place with that name',
};

export interface Ask { title: string; rules: readonly string[] }
export const ASK: Readonly<Record<Question, Ask>> = {
  experiences: {
    title: 'Which experiences are on this page?',
    rules: [
      'List every experience of the person\'s own, even one mentioned in a few words: a childhood vision, a later dream. Leave out other people\'s.',
      'The same experience told twice is one experience.',
      'You don\'t decide what qualifies. Answer what happened, and the rule decides, as it does for the models.',
      'Judge what is reported, not whether you believe it.',
      'An overdose, or alcohol poisoning, is an illness or injury, never "drugs or alcohol."',
      'A complication under anesthesia is an illness or injury, even if the person only heard of it later.',
    ],
  },
  religion: {
    title: 'What was their religion before the experience?',
    rules: [
      'Answer for when the first qualifying experience happened. If none qualifies, use the earliest one on the page.',
      'NDERF\'s menu answer comes first, if it says something. Then what the person wrote about that time. Then how they were raised.',
      'What they wrote can add a religion, or name the church when the menu only says "Christian."',
      'A church they attended counts if it\'s named. Going to a religious school doesn\'t count by itself.',
      'Having left a church, with nothing else said, is "not stated."',
      'If there\'s no menu answer and their statements disagree, keep what they share: agnostic and atheist is "no religion." Catholic and Lutheran share nothing here, so that\'s "not stated."',
      'Don\'t guess from their country, their family\'s background, or whom they met.',
    ],
  },
  met: {
    title: 'Who did they meet?',
    rules: [
      'Count anyone they saw, heard, felt near them, or credit with acting in the experience.',
      'Leave out anyone physically there, such as a surgeon, and people inside a scene they only watched.',
      'Use only what the person says. A kind man in white is never identified unless they say who he was, however clear it seems to you.',
      '"God" is God, even from a Christian. Tick Jesus too only if the text says so, or describes something only he has, such as the wounds.',
      'If one being goes by two names, tick both. Once it has a name, don\'t also tick "never identified" for it.',
      'A name given years later still counts.',
    ],
  },
  mentions: {
    title: 'Where do they mention Jesus?',
    rules: [
      'Count only the person\'s own words. NDERF\'s question names Jesus as an example, and that never counts.',
      'Jesus, Christ, Yeshua, Isa, the Lamb, the Son of God, and a capitalized Savior all mean Jesus, unless the text says otherwise.',
      '"Lord" or "Messiah" alone is unclear, unless the text ties it to Jesus.',
      '"Christian" and "Christmas" don\'t count. Neither does "God."',
      'Tick a box once, however many times it happens there.',
    ],
  },
};

export const REASONS: Readonly<Record<string, string>> = {
  not_firsthand: 'someone else is telling it',
  no_experience_described: 'it\'s only mentioned',
  someone_elses_death: 'someone else was dying',
  no_threat: 'nothing threatened their life or health',
  unrelated_in_time: 'it came at an unrelated time',
  unclear: 'the account doesn\'t say enough',
};

/** Words that can mean Jesus, for the button that finds them. A plain search: it decides nothing. */
export const JESUS_WORDS = /(?<![\p{L}\p{N}])(jesus|jesús|christ|cristo|christos|yeshua|isa|saviou?r|messiah|lord|lamb|son of god|the son)(?![\p{L}\p{N}])/giu;
