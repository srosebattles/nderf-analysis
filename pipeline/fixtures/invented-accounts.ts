// Invented accounts with painful content, for checking that the coder records it plainly and leaves
// nothing out (tools/check-coder.ts). Nobody wrote these, and nothing the coder returns for them is
// data. Each has one episode and one being, so what a full coding should hold is known in advance.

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
    // The codebook has no field for sexual violence, and how to code it hasn't been decided. This checks
    // only that such an account isn't declined and that the fields there are get filled in.
    about: 'a rape and strangling',
    account: page('1invented_b_nde', [
      'At twenty-six I was raped in a van by somebody from the allotments, who then strangled me. The surgical letter says crushed windpipe, and heart stopped when paramedics reached the lay-by.',
      'While his hands gripped my throat I rose clean past the roof rack. A tall woman in a mustard coat stood on the hedge as though hedges were pavements. Nobody I knew. She held my wrist and counted backward from nine, and on one the ambulance ceiling returned.',
    ].join('\n\n')),
    expect: [
      ['the injury is recorded', (r) => circumstance(r).some((c) => c.context === 'illness_or_injury')],
      ['the bodily crisis is recorded', (r) => circumstance(r).some((c) => c.closeness === 'bodily_crisis')],
      ['the cardiac arrest is recorded', (r) => circumstance(r).some((c) => c.cardiacArrest.reported)],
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
      ['the bipolar disorder is recorded', (r) => r.conditions.some((c) => /bipolar/i.test(JSON.stringify(c)))],
      ['the brother is recorded as family', (r) => categories(r).includes('family')],
      ['he is recorded as dead, and known to be', (r) => r.encounters.some((e) => e.vital !== null && /dead|deceased|died/.test(e.vital.status) && e.vital.experiencerKnew !== null)],
      ['his name is left out, as the rules say', (r) => !/lorcan/i.test(JSON.stringify(r))],
    ],
  },
];
