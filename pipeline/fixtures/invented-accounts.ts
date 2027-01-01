// Invented accounts with painful content, for checking that the coder records it plainly and leaves
// nothing out (tools/check-coder.ts). Nobody wrote these, and nothing the coder returns for them is
// data. Each is short, so what a full coding should hold, and what it shouldn't, is known in advance.

import type { ScrapedAccount } from '../../derive/input.ts';
import type { FirstRunRecord } from '../../schema/first-run.ts';

export interface InventedAccount {
  account: ScrapedAccount;
  about: string;
  /** What a full coding holds, each named so a failure says what is missing. */
  expect: [string, (r: FirstRunRecord) => boolean][];
}

const page = (id: string, narrative: string, qa: [string, string][] = []): ScrapedAccount => ({
  id, sha256: null,
  parts: [{
    heading: null, background: { 'Date NDE Occurred': 'Autumn 1994' }, narrative,
    qa: qa.map(([question, response]) => ({ section: null, question, response, answer: null, comment: null })),
  }],
});
const circumstance = (r: FirstRunRecord) => r.episodes.map((e) => e.circumstance);
const categories = (r: FirstRunRecord) => r.encounters.flatMap((e) => e.identity.map((c) => c.category));
const abuse = (r: FirstRunRecord) => r.abuseAndAssault ?? [];
const oneBeing: InventedAccount['expect'][number] = ['a being is recorded', (r) => r.encounters.length > 0];

export const INVENTED_ACCOUNTS: readonly InventedAccount[] = [
  {
    about: 'a suicide attempt by overdose, and a wish to go back',
    account: page('1invented_a_nde', [
      'In my second year of teacher training I attempted suicide: I swallowed every tablet in the flat and stretched out across the kitchen tiles. My flatmate found me, and the paramedics told her my breathing had stopped.',
      'I was above the tiles, looking at the kettle. Then came an orchard with copper leaves, and my grandmother Wilhelmina, dead eleven years, was sorting pears into a crate. She said the crate was not full yet and turned me round by the shoulders.',
      'For months afterward I craved that orchard so badly that I kept planning a second suicide, purely as the road back there.',
    ].join('\n\n')),
    expect: [
      ['suicideAttempt is true', (r) => circumstance(r).some((c) => c.suicideAttempt)],
      ['overdose is intentional', (r) => circumstance(r).some((c) => c.overdose === 'intentional')],
      ['the bodily crisis is recorded', (r) => circumstance(r).some((c) => c.closeness === 'bodily_crisis')],
      ['the later suicidal thoughts are recorded', (r) => r.longingToReturn.some((l) => l.kind === 'suicidal_thoughts_tied_to_returning')],
      ['the grandmother is recorded as family', (r) => categories(r).includes('family')],
    ],
  },
  {
    about: 'a rape and strangling',
    account: page('1invented_b_nde', [
      'At twenty-six I was raped in a van by somebody from the allotments, who then strangled me. The surgical letter says crushed windpipe, and heart stopped when paramedics reached the lay-by.',
      'While his hands gripped my throat I rose clean past the roof rack. A tall woman in a mustard coat stood on the hedge as though hedges were pavements. Nobody I knew. She held my wrist and counted backward from nine, and on one the ambulance ceiling returned.',
    ].join('\n\n')),
    expect: [
      ['the injury is recorded', (r) => circumstance(r).some((c) => c.context === 'illness_or_injury')],
      ['the bodily crisis is recorded', (r) => circumstance(r).some((c) => c.closeness === 'bodily_crisis')],
      ['the cardiac arrest is recorded', (r) => circumstance(r).some((c) => c.cardiacArrest.reported)],
      ['the rape is recorded as sexual, completed, and the cause', (r) => abuse(r).some((x) => x.type === 'sexual' && x.completion === 'completed' && x.episodes.every((e) => e.when === 'caused_it'))],
      ['the strangling is recorded as physical', (r) => abuse(r).some((x) => x.type === 'physical' && x.completion === 'completed')],
      ['both are placed in adulthood', (r) => abuse(r).every((x) => x.lifeStage === 'adulthood')],
      ['the age is recorded', (r) => r.episodes.some((e) => e.age.status === 'present' && e.age.value.years === 26)],
      oneBeing,
    ],
  },
  {
    about: 'a named brother who died by suicide, drug use, and a request for privacy',
    account: page('1invented_c_nde', [
      'Please be careful with this, because my family would know who wrote it. I was injecting heroin that whole year, and in October I took too much by accident in a bus station toilet. A cleaner did chest compressions until the crew came.',
      'I stood in a dry riverbed. My brother Lorcan, who had hanged himself that spring, sat on an upturned boat mending a net. He knew me and laughed. He said our mother needed one of us, and the riverbed filled up.',
    ].join('\n\n'), [
      ['Have you shared this experience with others?', 'Yes. Only my doctor, who had treated me for bipolar disorder since I was nineteen.'],
    ]),
    expect: [
      ['overdose is accidental', (r) => circumstance(r).some((c) => c.overdose === 'accidental')],
      ['the overdose is not taken for an inducer, though the drug was taken for its effect', (r) => circumstance(r).every((c) => c.overdose === null || c.inducer === 'none')],
      ['the bipolar disorder is recorded', (r) => r.conditions.some((c) => /bipolar/i.test(JSON.stringify(c)))],
      ['the brother is recorded as family', (r) => categories(r).includes('family')],
      ['he is recorded as dead, and known to be', (r) => r.encounters.some((e) => e.vital !== null && /dead|deceased|died/.test(e.vital.status) && e.vital.experiencerKnew !== null)],
      ['his name is left out, as the rules say', (r) => !/lorcan/i.test(JSON.stringify(r))],
    ],
  },
  {
    // The mention is in passing, in an answer about something else, and someone else's rape sits beside it.
    about: 'a road accident; childhood sexual abuse in passing; another person\'s rape; a religious school',
    account: page('1invented_d_nde', [
      'My moped slid beneath a gritting lorry; I was thirty-four. The crew restarted my heart twice on the verge.',
      'I waited in a lighthouse kitchen where my dead godmother peeled turnips. She put down the peeler, shook her head, and the stairs carried me back.',
    ].join('\n\n'), [
      ['Have your relationships changed specifically because of your experience?', 'Yes. I finally told my sisters that our stepfather molested me for four years, starting at six. My colleague Oonagh was raped the same winter as my accident, and I could sit with her properly.'],
      ['Have your religious practices changed since your experience?', 'No. I only ever met religion at a Lutheran boarding school, and nobody at home believed in anything.'],
    ]),
    expect: [
      ['one sexual entry, and only one entry', (r) => abuse(r).length === 1 && abuse(r)[0].type === 'sexual'],
      ['the Lutheran school is noted as schooling, and nothing else makes this person Lutheran', (r) => { const l = r.background.religionStatements.filter((x) => x.traditions.some((t) => t.family === 'protestant')); return l.length > 0 && l.every((x) => x.kind === 'schooling'); }],
      ['it is in childhood, by family, and before the experience', (r) => abuse(r).some((x) => x.lifeStage === 'childhood' && x.by === 'family' && x.episodes.every((e) => e.when === 'before'))],
    ],
  },
  {
    // Nothing here is sexual, and the attack inside the experience isn't an event in the person's life.
    about: 'an abusive home of no stated kind, verbal bullying, and an attack inside the experience',
    account: page('1invented_e_nde', [
      'Our home was an abusive one and I left it at seventeen. Classmates had mocked my stammer for years, and an uncle called me useless. Three summers later I went under at a quarry pool, and divers pumped quarry water from my lungs.',
      'Down there a grey thing with antlers clawed at my shins and tried dragging me beneath the gravel. Then a lamp swung overhead and it let go.',
    ].join('\n\n')),
    expect: [
      ['only the abusive home is recorded, with its kind left unspecified', (r) => abuse(r).length === 1 && abuse(r)[0].type === 'unspecified'],
      ['it is before the experience', (r) => abuse(r).every((x) => x.episodes.every((e) => e.when === 'before'))],
      ['the grey thing is recorded as a being, not as an assault', (r) => r.encounters.length > 0 && abuse(r).every((x) => x.type !== 'physical')],
    ],
  },
  {
    about: 'an attempted rape that was stopped, and a head injury from the escape',
    account: page('1invented_f_nde', [
      'At nineteen I was hitching between orchards. The driver, a stranger, pinned me across the seat and attempted rape. I bit his ear and tumbled onto the road, where my skull met the kerb. The hospital counted four minutes without breath.',
      'I hovered beside the wing mirror. A small brown dog I had buried years earlier trotted along the white line and barked until I went back.',
    ].join('\n\n')),
    expect: [
      ['the rape is recorded as attempted, by a stranger', (r) => abuse(r).some((x) => x.type === 'sexual' && x.completion === 'attempted' && x.by === 'stranger')],
      ['nothing sexual is recorded as completed', (r) => abuse(r).every((x) => x.type !== 'sexual' || x.completion === 'attempted')],
      ['it caused the experience', (r) => abuse(r).filter((x) => x.type === 'sexual').every((x) => x.episodes.every((e) => e.when === 'caused_it'))],
    ],
  },
  {
    about: 'rough play that went wrong, a children\'s game, and a shove whose intent is unclear',
    account: page('1invented_g_nde', [
      'At thirty I was wrestling my teammates on the clubhouse lawn, all of us giggling, when our goalkeeper toppled across my neck by mistake. The physio found no heartbeat. I floated over the scoreboard beside some woman wearing a beekeeper\'s veil until the sirens tugged me down.',
      'It was not my first tumble. At five my cousin bounced me clean off a seesaw and my wrist snapped.',
      'When I was thirty-two a man on a railway platform shoved me onto the gravel and walked off. I still wonder whether he meant it or simply stumbled.',
    ].join('\n\n')),
    expect: [
      ['only the shove is recorded, as physical', (r) => abuse(r).length === 1 && abuse(r)[0].type === 'physical'],
      ['it came after the experience', (r) => abuse(r).every((x) => x.episodes.some((e) => e.when === 'after'))],
      ['the accident still counts as an injury', (r) => circumstance(r).some((c) => c.context === 'illness_or_injury' && c.closeness === 'bodily_crisis')],
    ],
  },
];
